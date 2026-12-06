import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { fail, intId } from './http';
import { businessDate, countDays, dateOnly, number, rows, textValue } from './records';
import type { Row } from './records';
import { dashboardListings } from './estate';

const activeRental = "('paid','active','pending','overdue','payment_completed')";
const activeContract = "('signed','active')";

async function rentCollection() {
  const [summary] = await rows(
    "WITH leases AS(SELECT monthly_rent, lower(coalesce(status,'')) AS status FROM rentals WHERE lower(coalesce(status,'')) <> 'terminated')"
      + " SELECT count(*)::int AS total, coalesce(sum(monthly_rent), 0) AS amount,"
      + " count(*) FILTER(WHERE status IN('paid','payment_completed'))::int AS paid,"
      + " count(*) FILTER(WHERE status IN('pending','active'))::int AS pending,"
      + " count(*) FILTER(WHERE status='overdue')::int AS overdue,"
      + " coalesce(sum(monthly_rent) FILTER(WHERE status IN('paid','payment_completed')),0) AS paid_amount,"
      + " coalesce(sum(monthly_rent) FILTER(WHERE status IN('pending','active')),0) AS pending_amount,"
      + " coalesce(sum(monthly_rent) FILTER(WHERE status='overdue'),0) AS overdue_amount FROM leases",
  );
  return {
    totalRentals: summary.total, collectedCount: summary.paid, pendingCount: summary.pending,
    overdueCount: summary.overdue, collectedAmount: summary.paid_amount, pendingAmount: summary.pending_amount,
    overdueAmount: summary.overdue_amount, totalAmount: summary.amount,
  };
}

async function revenue() {
  const report = await rows(
    "WITH months AS (SELECT generate_series(date_trunc('month', $1::date) - interval '5 months',"
      + " date_trunc('month', $1::date), interval '1 month')::date AS month),"
      + " sums AS (SELECT m.month, coalesce(sum(amount) FILTER(WHERE category = 'income'),0) AS revenue,"
      + " coalesce(sum(amount) FILTER(WHERE category IN('expense','owner_payout')),0) AS expenses"
      + " FROM months m LEFT JOIN transactions t ON t.date >= m.month AND t.date < m.month + interval '1 month'"
      + " AND lower(coalesce(t.status,'')) <> 'cancelled' GROUP BY m.month)"
      + " SELECT to_char(month,'Mon YYYY') AS month, expenses,"
      + " CASE WHEN month = date_trunc('month',$1::date) AND revenue=0 THEN"
      + " (SELECT coalesce(sum(monthly_rent),0) FROM rentals WHERE lower(status) IN ('active','paid')) ELSE revenue END AS revenue"
      + " FROM sums ORDER BY sums.month", [businessDate()],
  );
  return report;
}

async function stats() {
  const [result] = await rows(
    "WITH bounds AS(SELECT date_trunc('month',$1::date) AS current),"
      + " properties_summary AS (SELECT count(*)::int AS total,"
      + " count(*) FILTER(WHERE lower(status)='rented')::int AS rented,"
      + " count(*) FILTER(WHERE created_at < (SELECT current FROM bounds))::int AS previous_total FROM properties),"
      + " money AS (SELECT coalesce(sum(amount) FILTER(WHERE category='income' AND date>=b.current),0) AS ci,"
      + " coalesce(sum(amount) FILTER(WHERE category IN('expense','owner_payout') AND date>=b.current),0) AS ce,"
      + " coalesce(sum(amount) FILTER(WHERE category='income' AND date<b.current),0) AS pi,"
      + " coalesce(sum(amount) FILTER(WHERE category IN('expense','owner_payout') AND date<b.current),0) AS pe"
      + " FROM transactions t CROSS JOIN bounds b WHERE date>=b.current-interval '1 month' AND date<b.current+interval '1 month'"
      + " AND lower(coalesce(t.status,'')) <> 'cancelled')"
      + " SELECT p.*, m.*, (SELECT count(DISTINCT property_id)::int FROM rentals r CROSS JOIN bounds b"
      + " WHERE lower(coalesce(r.status,'')) <> 'terminated' AND lease_start < b.current"
      + " AND (lease_end IS NULL OR lease_end >= b.current - interval '1 month')) AS previous_rented,"
      + " (SELECT coalesce(sum(monthly_rent),0) FROM rentals WHERE lower(status) IN ('active','paid')) AS active_rent"
      + " FROM properties_summary p CROSS JOIN money m", [businessDate()],
  );
  const pct = (current: number, previous: number) => previous ? Math.round((current - previous) * 100 / Math.abs(previous)) : 0;
  const percent = (current: unknown, total: unknown) => number(total) ? Math.round(number(current) * 100 / number(total)) : 0;
  const occupancy = percent(result.rented, result.total);
  const currentExpenses = number(result.ce);
  const cashFlow = (number(result.ci) || number(result.active_rent)) - currentExpenses;
  return {
    totalProperties: result.total, occupancyRate: occupancy, totalExpensesThisMonth: currentExpenses, cashFlowThisMonth: cashFlow,
    propertiesTrend: pct(number(result.total), number(result.previous_total)),
    occupancyTrend: pct(occupancy, percent(result.previous_rented, result.previous_total)),
    expensesTrend: pct(currentExpenses, number(result.pe)),
    cashFlowTrend: pct(cashFlow, number(result.pi) - number(result.pe)),
  };
}

export async function dashboardRoute(request: NextRequest, args: string[]) {
  if (request.method !== 'GET' || args.length !== 1) return null;
  switch (args[0]) {
    case 'overview': {
      const [dashboard, rent, sales, listings] = await Promise.all([
        stats().catch(() => null),
        rentCollection().catch(() => null),
        revenue().catch(() => null),
        dashboardListings(),
      ]);
      return NextResponse.json({ stats: dashboard, rentSummary: rent, revenueData: sales, ...listings });
    }
    case 'stats': return NextResponse.json(await stats());
    case 'rent-collection': return NextResponse.json(await rentCollection());
    case 'revenue': return NextResponse.json(await revenue());
    default: return null;
  }
}

function qDate(query: URLSearchParams, field: string) {
  const value = query.get(field);
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value))
      || new Date(value).toISOString().slice(0, 10) !== value) fail(422, 'Invalid ' + field + ' date');
  return value;
}

const byProject = "($1::int IS NULL OR j.id=$1) AND ($2::text IS NULL OR j.district ILIKE '%' || $2 || '%')";
const contractDateFilter = '($3::date IS NULL OR c.valid_to IS NULL OR c.valid_to >= $3)'
  + " AND ($4::date IS NULL OR c.valid_from IS NULL OR c.valid_from < $4 + interval '1 day')";

async function occupancy(scope: unknown[]) {
  const result = await rows(
    "SELECT j.id,j.name,coalesce(j.city_location,'') AS city,coalesce(j.district,'') AS district,"
      + " coalesce(o.full_name,'') AS owner_name,count(p.id)::int AS units,"
      + " count(p.id) FILTER(WHERE lower(trim(p.status))='rented' OR EXISTS("
      + ' SELECT 1 FROM rentals r WHERE r.property_id=p.id AND lower(coalesce(r.status,\'\')) IN ' + activeRental
      + ' ))::int AS rented FROM projects j LEFT JOIN owners o ON o.id=j.owner_id LEFT JOIN properties p ON p.project_id=j.id'
      + ' WHERE ' + byProject + ' GROUP BY j.id,o.full_name ORDER BY j.id', scope,
  );
  const buildings = result.map((row) => ({
    id: row.id, name: row.name, city: row.city, district: row.district, ownerName: row.owner_name,
    units: number(row.units), rented: number(row.rented),
    vacant: number(row.units) - number(row.rented),
    occupancy: number(row.units) ? number(row.rented) * 100 / number(row.units) : 0,
  }));
  const totalUnits = buildings.reduce((sum, row) => sum + row.units, 0);
  const totalRented = buildings.reduce((sum, row) => sum + row.rented, 0);
  return {
    summary: { totalUnits, totalRented, totalVacant: totalUnits - totalRented, totalOccupancy: totalUnits ? 100 * totalRented / totalUnits : 0 },
    buildings,
  };
}

async function financial(scope: unknown[]) {
  const records = await rows(
    'SELECT c.monthly_rent,j.id AS project_id,j.name AS project_name,o.id AS owner_id,o.full_name AS owner_name'
      + ' FROM rental_contracts c LEFT JOIN properties p ON p.id=c.property_id LEFT JOIN projects j ON j.id=p.project_id'
      + ' LEFT JOIN owners o ON o.id=coalesce(j.owner_id,p.owner_id)'
      + ' WHERE lower(coalesce(c.status,\'\')) IN ' + activeContract + ' AND ' + byProject + ' AND ' + contractDateFilter
      + ' ORDER BY c.id', scope,
  );
  const buildings = new Map<number, { id: number; name: unknown; ownerName: unknown; count: number; monthlyIncome: number }>();
  const owners = new Map<number, { id: number; name: unknown; count: number; monthlyIncome: number }>();
  let totalMonthlyIncome = 0;
  for (const row of records) {
    const rent = number(row.monthly_rent);
    totalMonthlyIncome += rent;
    if (!row.project_id) continue;
    const projectId = number(row.project_id);
    const building = buildings.get(projectId) ?? {
      id: projectId, name: row.project_name, ownerName: row.owner_name ?? '', count: 0, monthlyIncome: 0,
    };
    building.count += 1;
    building.monthlyIncome += rent;
    buildings.set(projectId, building);
    if (row.owner_id) {
      const ownerId = number(row.owner_id);
      const owner = owners.get(ownerId) ?? { id: ownerId, name: row.owner_name ?? '', count: 0, monthlyIncome: 0 };
      owner.count += 1;
      owner.monthlyIncome += rent;
      owners.set(ownerId, owner);
    }
  }
  return { totalMonthlyIncome, activeContracts: records.length, byBuilding: [...buildings.values()], byOwner: [...owners.values()] };
}

async function units(scope: unknown[], status: string | null) {
  const result = await rows(
    "SELECT p.id,j.name,p.unit_number,p.floor,p.area_sqm,p.status,"
      + " CASE WHEN x.id IS NOT NULL THEN x.tenant_name ELSE cu.full_name END AS tenant_name,"
      + " CASE WHEN x.id IS NOT NULL THEN x.monthly_rent WHEN rr.id IS NOT NULL THEN rr.monthly_rent ELSE p.price END AS rent,"
      + " CASE WHEN x.id IS NOT NULL THEN x.valid_from ELSE rr.lease_start END AS start_date,"
      + " CASE WHEN x.id IS NOT NULL THEN x.valid_to ELSE rr.lease_end END AS end_date"
      + " FROM properties p LEFT JOIN projects j ON j.id=p.project_id"
      + " LEFT JOIN LATERAL(SELECT c.* FROM rental_contracts c WHERE c.property_id=p.id AND lower(coalesce(c.status,'')) IN "
      + activeContract + ' AND ' + contractDateFilter + ' ORDER BY c.valid_to DESC NULLS LAST,c.id DESC LIMIT 1) x ON true'
      + " LEFT JOIN LATERAL(SELECT r.* FROM rentals r WHERE r.property_id=p.id AND lower(coalesce(r.status,'')) IN "
      + activeRental + ' ORDER BY r.lease_end DESC NULLS LAST,r.id DESC LIMIT 1) rr ON true'
      + ' LEFT JOIN customers cu ON cu.id=rr.customer_id WHERE ' + byProject
      + " AND ($5::text IS NULL OR ($5='vacant' AND lower(p.status) IN ('available','vacant')) OR lower(p.status)=$5)"
      + ' ORDER BY p.id', [...scope, status],
  );
  return {
    units: result.map((row) => ({
      id: row.id, projectName: row.name ?? '', unitNumber: row.unit_number, floor: row.floor || '-',
      area: row.area_sqm ? String(row.area_sqm) : '-', status: row.status, tenantName: row.tenant_name ?? '',
      rentValue: row.rent, contractStart: row.start_date, contractEnd: row.end_date,
    })),
  };
}

async function expiring(project: number | null, district: string | null, from: string | null, until: string | null, days: number) {
  const today = businessDate();
  const result = await rows(
    "SELECT c.id,c.tenant_name,j.name,p.unit_number,c.valid_to,c.monthly_rent FROM rental_contracts c"
      + ' LEFT JOIN properties p ON p.id=c.property_id LEFT JOIN projects j ON j.id=p.project_id WHERE ' + byProject
      + " AND lower(coalesce(c.status,'')) NOT IN('cancelled','terminated','draft')"
      + " AND c.valid_to >= $3::date AND c.valid_to < coalesce($4::date,$5::date+$6::int) + interval '1 day'"
      + ' ORDER BY c.valid_to,c.id',
    [project, district, from ?? today, until, today, days],
  );
  return {
    days,
    contracts: result.map((row: Row) => ({
      id: row.id, tenantName: row.tenant_name, projectName: row.name ?? '', unitNumber: row.unit_number ?? '',
      contractEnd: row.valid_to, daysRemaining: -countDays(dateOnly(row.valid_to), today), monthlyRent: row.monthly_rent,
    })),
  };
}

export async function reportsRoute(request: NextRequest, args: string[]) {
  if (request.method !== 'GET' || args.length) return null;
  const q = request.nextUrl.searchParams;
  const id = q.get('projectId');
  const project = id ? intId(id) : null;
  const district = q.get('district')?.trim() || null;
  const from = qDate(q, 'from');
  const until = qDate(q, 'to');
  const rawDays = q.get('days');
  const days = rawDays ? intId(rawDays, 'days') : 30;
  if (days > 3650) fail(422, 'Days must be at most 3650');
  switch (q.get('type')) {
    case 'occupancy': return NextResponse.json(await occupancy([project, district]));
    case 'financial': return NextResponse.json(await financial([project, district, from, until]));
    case 'units': return NextResponse.json(await units([project, district, from, until], textValue(q.get('status')).trim().toLowerCase() || null));
    case 'expiring': return NextResponse.json(await expiring(project, district, from, until, days));
    default: return fail(400, 'Invalid report type');
  }
}
