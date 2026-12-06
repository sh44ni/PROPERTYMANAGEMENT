import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { database, inTransaction } from './db';
import { bodyObject, data, fail, intId, noContent } from './http';
import {
  addFilter, addSearch, businessDate, countDays, dateOnly, find, insert, listPayload, pageDetails,
  nextCode, number, parseList, pick, remove, requiredText, rows, textValue, toClient, update, whereSql, yearPrefix,
} from './records';
import type { Database, Filters, Row } from './records';

const contactFields = 'full_name phone email id_type_1 id_number_1 id_front_1 id_back_1 id_type_2 id_number_2 id_front_2 id_back_2 address nationality';
const projectFields = 'name description cover_image status progress_percent start_date end_date total_units budget owner_id property_no building_name property_type mobile district floors facade_length transaction_type property_area city_location lane_number block complex_number street_number usage';
const propertyFields = 'name type listing_type status price area_sqm bedrooms bathrooms balconies floor electricity_meter maintenance unit_number location project_id owner_id images';
const rentalFields = 'monthly_rent deposit lease_start lease_end payment_due_day paid_until status notes';

const estate = {
  customers: { select: 'SELECT e.* FROM customers e', fields: contactFields + ' notes', search: ['e.full_name', 'e.code', 'e.phone', 'e.email', 'e.id_number_1'], prefix: 'CUS', name: 'full_name', order: 'e.id DESC' },
  owners: { select: 'SELECT e.*, (SELECT count(*)::int FROM properties p WHERE p.owner_id = e.id) AS property_count FROM owners e', fields: contactFields + ' nationality_custom', search: ['e.full_name', 'e.code', 'e.phone', 'e.email', 'e.id_number_1'], prefix: 'OWN', name: 'full_name', order: 'e.id DESC' },
  projects: { select: 'SELECT e.*, o.full_name AS owner_name FROM projects e LEFT JOIN owners o ON o.id = e.owner_id', fields: projectFields, search: ['e.name', 'e.code', 'e.city_location', 'e.district', 'e.building_name'], prefix: 'PRJ', name: 'name', order: 'e.created_at DESC NULLS LAST, e.id DESC' },
  properties: { select: 'SELECT e.*, p.name AS project_name, o.full_name AS owner_name FROM properties e LEFT JOIN projects p ON p.id = e.project_id LEFT JOIN owners o ON o.id = e.owner_id', fields: propertyFields, search: ['e.name', 'e.code', 'e.unit_number'], prefix: 'PRP', name: 'name', order: 'e.id DESC' },
} as const;

type Estate = keyof typeof estate;

const propertyDefaults = { type: 'Apartment', listing_type: 'Rent', status: 'Available', price: 0, area_sqm: 0 };
const projectDefaults = { status: 'Planning', progress_percent: 0 };
const rentalSelect = 'SELECT r.*, p.name AS property_name, p.code AS property_code, p.type AS property_type, p.unit_number,'
  + ' c.full_name AS customer_name, c.code AS customer_code, c.email AS customer_email, c.phone AS customer_phone'
  + ' FROM rentals r LEFT JOIN properties p ON p.id = r.property_id LEFT JOIN customers c ON c.id = r.customer_id';

function byValue(values: Row[], key: string) {
  const index = new Map<unknown, Row[]>();
  for (const value of values) {
    const group = index.get(value[key]) ?? [];
    group.push(value);
    index.set(value[key], group);
  }
  return index;
}

function basicContract(contract: Row) {
  const { id, contract_number, sale_contract_subtype, total_price, property_wilaya, status, created_at } = contract;
  return toClient({ id, contract_number, sale_contract_subtype, total_price, property_wilaya, status, created_at });
}

async function customerDetails(records: Row[], executor?: Database) {
  if (!records.length) return [];
  const ids = records.map((row) => row.id);
  const names = records.map((row) => textValue(row.full_name).trim().toLowerCase());
  const [rentals, sales] = await Promise.all([
    rows(rentalSelect + ' WHERE r.customer_id = ANY($1::int[]) ORDER BY r.id DESC', [ids], executor),
    rows('SELECT *, lower(trim(buyer_name)) AS buyer_match, lower(trim(seller_name)) AS seller_match FROM sale_contracts'
      + ' WHERE buyer_id = ANY($1::int[]) OR lower(trim(buyer_name)) = ANY($2::text[])'
      + ' OR lower(trim(seller_name)) = ANY($2::text[]) ORDER BY id DESC', [ids, names], executor),
  ]);
  const rentalsByCustomer = byValue(rentals, 'customer_id');
  const byBuyer = byValue(sales, 'buyer_id');
  const byBuyerName = byValue(sales, 'buyer_match');
  const bySeller = byValue(sales, 'seller_match');
  return records.map((customer, i) => {
    const leases = rentalsByCustomer.get(customer.id) ?? [];
    const active = leases.filter((record) => textValue(record.status).toLowerCase() !== 'terminated');
    const rental = active[0];
    const purchases = [...new Map([...(byBuyer.get(customer.id) ?? []), ...(byBuyerName.get(names[i]) ?? [])]
      .map((contract) => [contract.id, contract])).values()].sort((a, b) => number(b.id) - number(a.id));
    const sold = bySeller.get(names[i]) ?? [];
    const roles = [purchases.length ? 'buyer' : null, sold.length ? 'seller' : null, leases.length ? 'tenant' : null].filter(Boolean);
    let category = purchases.length ? 'buyer' : sold.length ? 'seller' : 'lead';
    let paidUntil: string | null = null;
    let daysOverdue = 0;
    if (rental) {
      if (['paid', 'payment_completed', 'completed'].includes(String(rental.status))) {
        category = 'paid_tenant';
      } else {
        paidUntil = dateOnly(rental.paid_until);
        daysOverdue = Math.max(0, countDays(paidUntil ?? rental.lease_start));
        category = paidUntil && paidUntil >= businessDate() ? 'paid_tenant'
          : daysOverdue > 14 ? 'overdue_tenant' : 'unpaid_tenant';
      }
    }
    const fields = Object.fromEntries((contactFields + ' notes').split(' ')
      .filter((field) => field !== 'full_name').map((field) => [field, customer[field] ?? '']));
    return {
      ...toClient({ ...customer, ...fields }),
      stakeholderCategory: category,
      activeRentalsCount: active.length,
      activePropertyName: rental?.property_name ?? null,
      activeUnitNumber: rental?.unit_number ?? null,
      monthlyRent: rental?.monthly_rent ?? null,
      paidUntil,
      daysOverdue,
      purchasedPropertiesCount: purchases.length,
      soldPropertiesCount: sold.length,
      totalPurchasedValue: purchases.reduce((sum, row) => sum + number(row.total_price), 0),
      totalSoldValue: sold.reduce((sum, row) => sum + number(row.total_price), 0),
      customerRoles: roles.length ? roles : ['lead'],
      purchasedContracts: purchases.map((row) => ({
        ...basicContract(row), propertyLocation: row.property_location, propertyLandNumber: row.property_land_number,
      })),
      soldContracts: sold.map((row) => ({ ...basicContract(row), buyerName: row.buyer_name })),
    };
  });
}

async function serialize(table: Estate, records: Row[], executor?: Database): Promise<Row[]> {
  if (table === 'customers') return customerDetails(records, executor);
  return records.map((row) => {
    const result = toClient(row);
    if (table === 'owners') result.phone ??= '';
    if (table === 'properties') result.images = parseList(row.images);
    if (table === 'projects') {
      result.progressPercent ??= 0;
      result.startDate = dateOnly(row.start_date);
      result.endDate = dateOnly(row.end_date);
    }
    return result;
  });
}

function estateFilters(table: Estate, query: URLSearchParams) {
  const filters: Filters = { values: [], where: [] };
  addSearch(filters, [...estate[table].search], query);
  const apply = (key: string, clause: string, alias?: string) => {
    const value = query.get(key) || (alias ? query.get(alias) : null);
    if (value) addFilter(filters, clause, clause.startsWith('lower(') ? value.trim().toLowerCase() : value);
  };
  if (table === 'properties') {
    apply('type', 'e.type = ?');
    apply('listing_type', 'e.listing_type = ?', 'listingType');
    apply('status', 'lower(e.status) = ?');
    apply('project_id', 'e.project_id = ?', 'projectId');
    apply('owner_id', 'e.owner_id = ?', 'ownerId');
  }
  if (table === 'projects') apply('status', 'e.status = ?');
  if (table === 'customers') apply('nationality', 'e.nationality = ?');
  return filters;
}

const directoryFilters = {
  customers: { nationality: 'nationality' },
  properties: { type: 'type', listingType: 'listing_type', status: 'status', projectId: 'project_id' },
};

function directorySearch(filters: Filters, q: URLSearchParams, fields: string[]) {
  const search = q.get('search')?.trim();
  if (!search) return;
  addFilter(filters, '(' + fields.map((field) => "strpos(lower(coalesce(" + field + ",'')), lower(?)) > 0").join(' OR ') + ')', search);
}

async function directory(request: NextRequest, table: 'customers' | 'properties') {
  const q = request.nextUrl.searchParams;
  const { page, pageSize } = pageDetails(q, false, true);
  const isCustomer = table === 'customers';
  const filters: Filters = { where: [], values: isCustomer ? [businessDate()] : [] };
  for (const [key, field] of Object.entries(directoryFilters[table])) {
    const value = q.get(key);
    if (value) addFilter(filters, field + ' = ?', key === 'projectId' ? intId(value) : value);
  }

  const view = q.get('view');
  if (isCustomer && view) {
    if (view === 'buyer') filters.where.push('purchases > 0');
    else if (view === 'seller') filters.where.push('is_seller');
    else addFilter(filters, 'category = ?', view);
  }

  directorySearch(filters, q, isCustomer
    ? ['full_name', 'code', 'phone', 'email', 'id_number_1', 'property_name']
    : ['name', 'code', 'unit_number', 'project_name', 'owner_name']);

  const customers = `
    SELECT e.id, e.full_name, e.code, e.phone, e.email, e.id_number_1, e.nationality,
      p.name AS property_name, r.monthly_rent, b.count AS purchases, s.seller AS is_seller,
      CASE WHEN r.id IS NULL OR r.status IN ('paid','payment_completed','completed') THEN 0
        ELSE greatest(0, $1::date - coalesce(r.paid_until,r.lease_start)) END AS days_overdue,
      CASE WHEN r.id IS NOT NULL THEN
        CASE WHEN r.status IN ('paid','payment_completed','completed') OR r.paid_until >= $1::date THEN 'paid_tenant'
          WHEN $1::date - coalesce(r.paid_until,r.lease_start) > 14 THEN 'overdue_tenant' ELSE 'unpaid_tenant' END
        WHEN b.count > 0 THEN 'buyer' WHEN s.seller THEN 'seller' ELSE 'lead' END AS category
    FROM customers e
    LEFT JOIN LATERAL (
      SELECT id, status, property_id, monthly_rent, paid_until, lease_start FROM rentals
      WHERE customer_id=e.id AND lower(coalesce(status,'')) <> 'terminated' ORDER BY id DESC LIMIT 1
    ) r ON true
    LEFT JOIN properties p ON p.id=r.property_id
    LEFT JOIN LATERAL (
      SELECT count(*) AS count FROM sale_contracts
      WHERE buyer_id=e.id OR lower(trim(buyer_name))=lower(trim(e.full_name))
    ) b ON true
    CROSS JOIN LATERAL (
      SELECT EXISTS (SELECT 1 FROM sale_contracts WHERE lower(trim(seller_name))=lower(trim(e.full_name))) AS seller
    ) s`;
  const properties = `SELECT e.id, e.name, e.code, e.unit_number, e.project_id, e.area_sqm, e.price, e.status,
    e.listing_type, e.type, p.name AS project_name, o.full_name AS owner_name
    FROM properties e LEFT JOIN projects p ON p.id=e.project_id LEFT JOIN owners o ON o.id=e.owner_id`;
  const sort = q.get('sort') ?? '';
  const order = (isCustomer
    ? ({ name_asc: 'lower(full_name), ', purchased_desc: 'purchases DESC, ',
      rent_desc: 'monthly_rent DESC NULLS LAST, ', overdue_desc: 'days_overdue DESC, ' } as Record<string, string>)[sort]
    : ({ name_asc: 'lower(name), ', price_desc: 'price DESC, ', price_asc: 'price ASC, ',
      area_desc: 'area_sqm DESC, ' } as Record<string, string>)[sort]) ?? '';
  // Only predefined sort keys become part of the SQL text.
  const requestedSort = ['name_asc', 'purchased_desc', 'rent_desc', 'overdue_desc', 'price_desc', 'price_asc', 'area_desc'].includes(sort) ? order : '';
  const summaries = isCustomer
    ? "count(*) FILTER (WHERE purchases > 0)::int AS buyers, count(*) FILTER (WHERE is_seller)::int AS sellers,"
      + " count(*) FILTER (WHERE category='paid_tenant')::int AS paid, count(*) FILTER (WHERE category='unpaid_tenant')::int AS unpaid,"
      + " count(*) FILTER (WHERE category='overdue_tenant')::int AS overdue, count(*) FILTER (WHERE category='lead')::int AS lead"
    : "count(*) FILTER (WHERE status='Available')::int AS available, count(*) FILTER (WHERE status='Rented')::int AS rented,"
      + " count(*) FILTER (WHERE status='Sold')::int AS sold, coalesce(sum(price) FILTER (WHERE listing_type='Rent'),0) AS rent_potential,"
      + " count(*) FILTER (WHERE listing_type='Rent')::int AS rental_units, count(*) FILTER (WHERE type='Apartment')::int AS apartments,"
      + " count(*) FILTER (WHERE type='Villa')::int AS villas, count(*) FILTER (WHERE type='Shop')::int AS shops";
  const limit = filters.values.length + 1;
  const [result] = await rows(
    'WITH profiles AS MATERIALIZED (' + (isCustomer ? customers : properties) + '), filtered AS (SELECT * FROM profiles' + whereSql(filters) + ')'
    + ' SELECT array(SELECT id FROM filtered ORDER BY ' + requestedSort + 'id DESC LIMIT $' + limit + ' OFFSET $' + (limit + 1) + ') AS ids,'
    + ' (SELECT count(*)::int FROM filtered) AS total,'
    + ' (SELECT row_to_json(summary) FROM (SELECT count(*)::int AS all, ' + summaries + ' FROM profiles) summary) AS overview',
    [...filters.values, pageSize, ((page ?? 1) - 1) * pageSize],
  );
  const ids = result.ids as number[];
  const records = ids.length ? await rows(estate[table].select + ' WHERE e.id=ANY($1::int[])'
    + ' ORDER BY array_position($1::int[],e.id)', [ids]) : [];
  return data({ items: await serialize(table, records), total: result.total, overview: toClient(result.overview as Row) });
}

export async function singleEstate(table: Estate, id: number, executor?: Database) {
  const records = await rows(estate[table].select + ' WHERE e.id = $1', [id], executor);
  if (!records.length) fail(404, 'Record not found');
  return (await serialize(table, records, executor))[0];
}

function estateBody(table: Estate, body: Row, create: boolean) {
  const shape = estate[table];
  const fields = pick(body, shape.fields, table === 'properties');
  if (create || table === 'customers' || table === 'properties' || fields[shape.name] !== undefined) {
    if (!create && (table === 'projects' || table === 'owners') && fields[shape.name] === null) {
      delete fields[shape.name];
    } else {
      fields[shape.name] = requiredText(fields[shape.name], shape.name);
    }
  }
  if (table === 'properties') {
    for (const field of ['price', 'area_sqm']) {
      const value = fields[field] ?? 0;
      if (typeof value !== 'number' || value < 0) fail(422, 'Invalid ' + field);
    }
    fields.images = JSON.stringify(Array.isArray(fields.images) ? fields.images : []);
    return { ...propertyDefaults, ...fields };
  }
  if (table === 'projects') {
    for (const field of ['start_date', 'end_date']) {
      if (Object.hasOwn(fields, field)) fields[field] = dateOnly(fields[field]);
    }
    return create ? { ...projectDefaults, ...fields } : fields;
  }
  if (table === 'customers' || (table === 'owners' && Object.hasOwn(fields, 'phone'))) fields.phone ??= '';
  return fields;
}

export async function estateRoute(request: NextRequest, table: Estate, args: string[]) {
  const [rawId, nested, extra] = args;
  if (rawId === 'directory' && !nested && request.method === 'GET' && (table === 'customers' || table === 'properties')) {
    return directory(request, table);
  }
  if (table === 'properties' && rawId === 'register-building' && !nested && request.method === 'POST') {
    return registerBuilding(await bodyObject(request));
  }
  if (!rawId && request.method === 'GET') {
    const q = request.nextUrl.searchParams;
    const filters = estateFilters(table, q);
    const compact = q.get('compact');
    if (compact === '1' || (table === 'customers' && compact === 'contract')) {
      const columns = {
        customers: compact === 'contract' ? 'id, code, full_name, phone, email, id_number_1, id_number_2, address' : 'id, code, full_name',
        owners: 'id, code, full_name', projects: 'id, code, name',
        properties: 'id, code, name, unit_number, project_id, owner_id',
      }[table];
      const records = await rows('SELECT ' + columns + ' FROM ' + table + ' e' + whereSql(filters)
        + ' ORDER BY ' + estate[table].order, filters.values);
      return data(records.map(toClient));
    }
    const category = table === 'customers' && q.get('category');
    const { page, pageSize } = pageDetails(q, table === 'properties');
    const from = whereSql(filters);
    const ordered = estate[table].select + from + ' ORDER BY ' + estate[table].order;
    if (page && !category) {
      const [records, [count]] = await Promise.all([
        rows(ordered + ' LIMIT $' + (filters.values.length + 1) + ' OFFSET $' + (filters.values.length + 2),
          [...filters.values, pageSize, (page - 1) * pageSize]),
        rows('SELECT count(*) AS total FROM ' + table + ' e' + from, filters.values),
      ]);
      return NextResponse.json({ data: await serialize(table, records), total: Number(count.total), page, pageSize });
    }
    const records = await rows(ordered, filters.values);
    let items = await serialize(table, records);
    if (category) items = items.filter((item) => item.stakeholderCategory === category);
    return NextResponse.json(listPayload(items, q, { aliases: table === 'properties' }));
  }
  if (!rawId && request.method === 'POST') {
    const fields = estateBody(table, await bodyObject(request), true);
    return data(await inTransaction(async (db) => {
      const code = await nextCode(db, table, 'code', yearPrefix(estate[table].prefix));
      const row = await insert(table, { ...fields, code }, db);
      return singleEstate(table, number(row.id), db);
    }), 201);
  }
  if (!rawId || extra) return null;
  const id = intId(rawId);

  if (table === 'projects' && nested) return projectActivity(request, id, nested);
  if (table === 'properties' && nested === 'status' && request.method === 'PATCH') {
    const body = await bodyObject(request);
    return data(await inTransaction(async (db) => {
      await update(table, id, { status: requiredText(body.status, 'Status') }, db);
      return singleEstate(table, id, db);
    }));
  }
  if (nested) return null;
  if (request.method === 'GET') return data(await singleEstate(table, id));
  if (request.method === 'PUT') {
    const fields = estateBody(table, await bodyObject(request), false);
    return data(await inTransaction(async (db) => {
      await update(table, id, fields, db);
      if (table === 'projects' && fields.name) {
        await db.query('UPDATE documents SET project_name = $1 WHERE project_id = $2', [fields.name, id]);
      }
      return singleEstate(table, id, db);
    }));
  }
  if (request.method === 'DELETE') {
    await inTransaction(async (db) => {
      await find(table, id, db, true);
      if (table === 'owners') {
        const [usage] = await rows('SELECT EXISTS(SELECT 1 FROM properties WHERE owner_id=$1)'
          + ' OR EXISTS(SELECT 1 FROM projects WHERE owner_id=$1) AS in_use', [id], db);
        if (usage.in_use) fail(400, 'Cannot delete owner linked to properties or projects.');
      }
      if (table === 'customers') {
        const [usage] = await rows('SELECT EXISTS(SELECT 1 FROM rentals WHERE customer_id=$1 AND status <> \'terminated\') AS in_use', [id], db);
        if (usage.in_use) fail(400, 'Cannot delete customer with an active rental lease.');
      }
      await remove(table, id, db);
    });
    if (table === 'projects') return noContent();
    return NextResponse.json({ message: ({ properties: 'Property', owners: 'Owner', customers: 'Customer' }[table]) + ' deleted successfully' });
  }
  return null;
}

async function projectActivity(request: NextRequest, id: number, nested: string) {
  if (request.method === 'GET' && nested === 'progress-updates') {
    await find('projects', id);
    return data((await rows('SELECT * FROM project_progress_updates WHERE project_id=$1 ORDER BY created_at DESC NULLS LAST, id DESC', [id])).map(toClient));
  }
  if (request.method === 'POST' && nested === 'progress-update') {
    const body = await bodyObject(request);
    if (!Number.isInteger(body.percent) || number(body.percent) < 0 || number(body.percent) > 100) fail(422, 'Invalid progress percentage');
    return data(await inTransaction(async (db) => {
      await update('projects', id, { progress_percent: body.percent }, db);
      return toClient(await insert('project_progress_updates', {
        project_id: id, percent: body.percent, comment: body.comment ?? null,
        images: body.images === undefined || body.images === null ? null : typeof body.images === 'string' ? body.images : JSON.stringify(body.images),
      }, db));
    }), 201);
  }
  return null;
}

async function registerBuilding(body: Row) {
  let units = textValue(body.unit_numbers ?? body.unitNumbers).split(/[,\n]+/).map((unit) => unit.trim()).filter(Boolean);
  const totalUnits = number(body.total_units ?? body.totalUnits);
  if (!units.length && totalUnits > 0) units = Array.from({ length: totalUnits }, (_, index) => String(index + 1));
  if (!units.length) fail(400, 'No unit numbers provided');

  const building = textValue(body.building_name ?? body.buildingName).trim();
  const projectFields = Object.fromEntries(Object.entries({
    name: building, building_name: building, city_location: body.building_location, property_no: body.building_number,
    lane_number: body.alley_number, block: body.block_number, complex_number: body.complex_number,
    street_number: body.street_number, usage: body.usage, property_type: body.usage, floors: body.floors,
    total_units: totalUnits, owner_id: body.owner_id,
  }).filter(([, value]) => value !== undefined && value !== null && value !== '' && value !== 0));
  const propertyValues = pick(body, 'type listing_type area_sqm bedrooms bathrooms', true);
  const projectId = body.project_id ?? body.projectId;
  return inTransaction(async (db) => {
    let project;
    if (projectId) {
      project = await update('projects', intId(String(projectId)), projectFields, db);
    } else {
      if (!building) fail(400, 'Please select an existing project or enter a Building Name');
      const code = await nextCode(db, 'projects', 'code', yearPrefix('PRJ'));
      project = await insert('projects', { status: 'Completed', total_units: units.length, ...projectFields, code }, db);
    }
    const owner = project.owner_id ? await find('owners', number(project.owner_id), db) : null;
    const properties = [];
    for (const unit of units) {
      const code = await nextCode(db, 'properties', 'code', yearPrefix('PRP'));
      const property = await insert('properties', {
        ...propertyDefaults, ...propertyValues, code, price: number(body.base_price ?? body.basePrice),
        name: String(project.name) + ' - Unit ' + unit, unit_number: unit,
        location: project.city_location || project.district, project_id: project.id, owner_id: project.owner_id, images: '[]',
      }, db);
      properties.push({ ...toClient(property), images: [], projectName: project.name, ownerName: owner?.full_name ?? null });
    }
    return NextResponse.json({
      data: properties, totalCreated: properties.length, project: { id: project.id, name: project.name, code: project.code },
    }, { status: 201 });
  });
}

export async function dashboardListings() {
  const [properties, rentals] = await Promise.allSettled([
    rows(estate.properties.select + " WHERE lower(e.status) = 'available' ORDER BY e.id DESC LIMIT 6")
      .then((records) => serialize('properties', records)),
    rows(rentalSelect + " WHERE lower(coalesce(r.status, '')) <> 'terminated'"
      + ' AND (r.paid_until IS NOT NULL OR r.lease_start IS NOT NULL)'
      + ' AND (r.paid_until IS NULL OR r.paid_until < $1::date) ORDER BY r.id DESC LIMIT 5', [businessDate()])
      .then((records) => records.map(rentalOutput)),
  ]);
  return {
    properties: properties.status === 'fulfilled' ? properties.value : null,
    rentals: rentals.status === 'fulfilled' ? rentals.value : null,
  };
}

function rentalOutput(row: Row) {
  const paid = dateOnly(row.paid_until);
  const start = dateOnly(row.lease_start);
  const status = textValue(row.status).toLowerCase() === 'terminated' ? 'terminated'
    : paid && paid >= businessDate() ? 'paid'
    : !paid && !start ? 'active'
    : countDays(paid ?? start) > 14 ? 'overdue' : 'pending';
  return {
    ...toClient(row), leaseStart: start ?? '', leaseEnd: dateOnly(row.lease_end) ?? '', paidUntil: paid, status,
    notes: row.notes ?? '', deposit: row.deposit ?? 0, propertyType: row.property_type ?? 'Apartment',
    paymentDueDay: row.payment_due_day || 1,
  };
}

async function singleRental(id: number, executor?: Database) {
  const [row] = await rows(rentalSelect + ' WHERE r.id = $1', [id], executor);
  if (!row) fail(404, 'Rental not found');
  return rentalOutput(row);
}

export async function rentalRoute(request: NextRequest, args: string[]) {
  const [rawId, action, extra] = args;
  if (extra) return null;
  if (!rawId && request.method === 'GET') {
    const query = request.nextUrl.searchParams;
    const allowed = (query.get('status') || query.get('status_filter') || '').split(',').map((value) => value.trim().toLowerCase()).filter(Boolean);
    const term = query.get('search')?.trim().toLowerCase();
    const records = (await rows(rentalSelect + ' ORDER BY r.id DESC')).map(rentalOutput)
      .filter((row) => !allowed.length || allowed.includes(row.status))
      .filter((row) => !term || ['code', 'propertyName', 'unitNumber', 'customerName', 'customerPhone']
        .some((key) => textValue((row as Row)[key]).toLowerCase().includes(term)));
    return NextResponse.json({ data: records, total: records.length });
  }
  if (!rawId && request.method === 'POST') {
    const body = await bodyObject(request);
    const propertyId = intId(String(body.propertyId), 'property ID');
    const customerId = intId(String(body.customerId), 'customer ID');
    const fields = pick(body, rentalFields);
    if (typeof fields.monthly_rent !== 'number' || fields.monthly_rent < 0 || !fields.lease_start || !fields.lease_end) fail(422, 'Invalid rental agreement');
    return data(await inTransaction(async (db) => {
      await find('properties', propertyId, db, true);
      await find('customers', customerId, db);
      const code = await nextCode(db, 'rentals', 'code', yearPrefix('RNT'));
      const row = await insert('rentals', {
        deposit: 0, payment_due_day: 1, ...fields, code, property_id: propertyId, customer_id: customerId,
        status: textValue(fields.paid_until) >= businessDate() ? 'paid' : 'active',
      }, db);
      await update('properties', propertyId, { status: 'Rented' }, db);
      return singleRental(number(row.id), db);
    }), 201);
  }
  if (!rawId) return null;
  const id = intId(rawId);
  if (action === 'mark-paid' && request.method === 'PATCH') {
    const [year, month] = businessDate().split('-').map(Number);
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    return data(await inTransaction(async (db) => {
      await update('rentals', id, { paid_until: end, status: 'paid' }, db);
      return singleRental(id, db);
    }));
  }
  if (action) return null;
  if (request.method === 'GET') return data(await singleRental(id));
  if (request.method === 'PUT') {
    const fields = Object.fromEntries(Object.entries(pick(await bodyObject(request), rentalFields)).filter(([, value]) => value != null));
    await update('rentals', id, fields, database());
    return data(await singleRental(id));
  }
  if (request.method === 'DELETE') {
    await inTransaction(async (db) => {
      const row = await update('rentals', id, { status: 'terminated' }, db);
      await update('properties', number(row.property_id), { status: 'Available' }, db);
    });
    return NextResponse.json({ message: 'Rental agreement terminated successfully and property status set to Available' });
  }
  return null;
}
