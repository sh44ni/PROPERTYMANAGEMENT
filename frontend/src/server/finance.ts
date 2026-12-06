import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { inTransaction } from './db';
import { bodyObject, data, fail, intId } from './http';
import {
  addFilter, addSearch, find, insert, listPayload, nextCode, number, numeric, pageDetails, pick, remove,
  requiredText, rows, textValue, toClient, update, whereSql, yearPrefix,
} from './records';
import type { Database, Filters, Row } from './records';
import type { PoolClient } from 'pg';

const rentalFields = 'status landlord_name landlord_cr landlord_pobox landlord_postal_code landlord_address landlord_phone landlord_civil_id tenant_id tenant_name tenant_id_passport tenant_labour_card tenant_phone tenant_email tenant_sponsor tenant_cr tenant_address property_id property_land_number property_area property_built_up_area property_district_number property_street_number property_location property_map_number property_building_name property_apartment_number property_floor_number valid_from valid_to agreement_period agreement_period_unit monthly_rent payment_frequency payment_timing payment_months notes landlord_signature landlord_sign_date tenant_signature tenant_sign_date';
const saleFields = 'status sale_contract_subtype seller_name seller_national_id seller_cr seller_nationality seller_address seller_phone project_id buyer_id buyer_name buyer_national_id buyer_cr buyer_nationality buyer_address buyer_phone buyer_email property_wilaya property_governorate property_phase property_land_number property_area property_built_up_area property_district_number property_street_number property_location property_map_number total_price total_price_words deposit_amount deposit_amount_words deposit_date remaining_amount remaining_amount_words remaining_due_date final_payment_amount final_payment_words construction_start_date construction_end_date notes contract_notes seller_signature buyer_signature';

const contractConfig = {
  rental: {
    table: 'rental_contracts', fields: rentalFields, prefix: 'RNT',
    select: 'SELECT c.* FROM rental_contracts c',
    search: ['c.contract_number', 'c.tenant_name', 'c.landlord_name', 'c.property_building_name', 'c.property_location'],
  },
  sale: {
    table: 'sale_contracts', fields: saleFields, prefix: 'SLE',
    select: 'SELECT c.*, p.name AS project_name FROM sale_contracts c LEFT JOIN projects p ON p.id = c.project_id',
    search: ['c.contract_number', 'c.buyer_name', 'c.seller_name', 'c.property_wilaya', 'c.property_location'],
  },
} as const;
type ContractKind = keyof typeof contractConfig;

function pickContractChild(row: Row) {
  const child = { ...row };
  delete child.sale_contract_id;
  return child;
}

async function contractRows(kind: ContractKind, filters: Filters, db?: Database): Promise<Row[]> {
  const config = contractConfig[kind];
  const items = await rows(config.select + whereSql(filters) + ' ORDER BY c.created_at DESC NULLS LAST, c.id DESC', filters.values, db);
  if (kind === 'rental') return items.map((item) => ({
    ...toClient(item), contractType: 'rental', status: item.status || 'signed',
    validFrom: item.valid_from || '', validTo: item.valid_to || '', createdAt: item.created_at || '', updatedAt: item.updated_at || '',
    agreementPeriodUnit: item.agreement_period_unit || 'months', paymentFrequency: item.payment_frequency || 'monthly',
    paymentTiming: item.payment_timing || 'advance',
  }));
  if (!items.length) return [];
  const idList = items.map((contract) => contract.id);
  const [installments, attachments] = await Promise.all([
    rows('SELECT * FROM sale_contract_installments WHERE sale_contract_id=ANY($1::int[]) ORDER BY "order" NULLS LAST, id', [idList], db),
    rows('SELECT * FROM sale_contract_attachments WHERE sale_contract_id=ANY($1::int[]) ORDER BY id', [idList], db),
  ]);
  return items.map((item) => ({
    ...toClient(item), contractType: 'sale', status: item.status || 'signed',
    createdAt: item.created_at || '', updatedAt: item.updated_at || '',
    installments: installments.filter((row) => row.sale_contract_id === item.id)
      .map((row) => toClient(pickContractChild(row))),
    attachments: attachments.filter((row) => row.sale_contract_id === item.id)
      .map((row) => toClient(pickContractChild(row))),
  }));
}

export async function singleContract(kind: ContractKind, id: number, db?: Database) {
  const [contract] = await contractRows(kind, { where: ['c.id = $1'], values: [id] }, db);
  if (!contract) fail(404, 'Contract not found');
  return contract;
}

async function newCustomer(fields: Row, kind: ContractKind, db: PoolClient) {
  const role = kind === 'rental' ? 'tenant' : 'buyer';
  const customerId = fields[role + '_id'];
  if (customerId) return customerId;
  const name = textValue(fields[role + '_name']).trim();
  if (!name) return null;
  // Serialize matching against a concurrent contract for the same name.
  await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['telal:contract-customer:' + name]);
  const [existing] = await rows('SELECT id FROM customers WHERE full_name = $1 ORDER BY id LIMIT 1', [name], db);
  if (existing) return existing.id;
  const code = await nextCode(db, 'customers', 'code', yearPrefix('CUS'));
  const idNumber = textValue(fields[kind === 'rental' ? 'tenant_id_passport' : 'buyer_national_id']);
  const customer = await insert('customers', {
    code, full_name: name, phone: fields[role + '_phone'] || '', email: fields[role + '_email'] || null,
    id_type_1: idNumber.length < 12 ? 'Civil ID' : 'Passport', id_number_1: idNumber || null,
    address: fields[role + '_address'] || null,
  }, db);
  return customer.id;
}

async function writeInstallments(body: Row, id: number, db: PoolClient) {
  if (body.installments == null) return;
  if (!Array.isArray(body.installments)) fail(422, 'Invalid installments');
  await db.query('DELETE FROM sale_contract_installments WHERE sale_contract_id = $1', [id]);
  for (const [order, item] of body.installments.entries()) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) fail(422, 'Invalid installment');
    const fields = pick(item, 'label amount amount_words due_date');
    numeric(fields.amount, 'installment amount');
    await insert('sale_contract_installments', { ...fields, sale_contract_id: id, order }, db);
  }
}

export async function contractRoute(request: NextRequest, args: string[]) {
  const [kind, rawId, action] = args;
  if (!kind && request.method === 'GET') {
    const query = request.nextUrl.searchParams;
    const type = query.get('contract_type') || query.get('type');
    const status = query.get('status')?.trim().toLowerCase();
    const listing = (name: ContractKind) => {
      if (type && type !== 'all' && type !== name) return [];
      const filters: Filters = { where: [], values: [] };
      addSearch(filters, [...contractConfig[name].search], query);
      if (status) addFilter(filters, 'lower(c.status) = ?', status);
      return contractRows(name, filters);
    };
    const [rental, sale] = await Promise.all([listing('rental'), listing('sale')]);
    const contracts = [...rental, ...sale];
    const summary = {
      totalContracts: contracts.length, rentalCount: rental.length, saleCount: sale.length,
      totalRentalVolume: rental.reduce((sum, row) => sum + (row.status === 'draft' ? 0 : number(row.monthlyRent)), 0),
      totalSalesPortfolio: sale.reduce((sum, row) => sum + (row.status === 'draft' ? 0 : number(row.totalPrice)), 0),
    };
    if (pageDetails(query).page) {
      const sorted = contracts.sort((a, b) => new Date(String(b.createdAt)).valueOf() - new Date(String(a.createdAt)).valueOf());
      return NextResponse.json({ ...listPayload(sorted, query), summary });
    }
    return NextResponse.json({ contracts, rental, sale, total: contracts.length, summary });
  }

  if (kind !== 'sale' && kind !== 'rental' || action) return null;
  const config = contractConfig[kind];
  if (!rawId && request.method === 'POST') {
    const body = await bodyObject(request);
    const fields = pick(body, config.fields);
    const required = kind === 'rental'
      ? ['tenant_name', 'tenant_id_passport', 'tenant_phone', 'valid_from', 'valid_to']
      : ['seller_name', 'buyer_name', 'property_wilaya'];
    for (const column of required) {
      // The legacy UI allows blank identification and phone fields on drafts.
      if (fields.status === 'draft' && ['tenant_id_passport', 'tenant_phone'].includes(column)) {
        fields[column] = textValue(fields[column]).trim();
      } else {
        fields[column] = requiredText(fields[column], column).trim();
      }
    }
    const amount = numeric(fields[kind === 'rental' ? 'monthly_rent' : 'total_price'], 'contract amount');
    if (amount < 0) fail(422, 'Contract amount must be non-negative');
    const defaults = kind === 'rental'
      ? { landlord_name: 'Telal Al-Bidaya LLC', agreement_period_unit: 'months', payment_frequency: 'monthly', payment_timing: 'advance' }
      : { sale_contract_subtype: 'residential_house', deposit_amount: 0, remaining_amount: 0, final_payment_amount: 0 };
    for (const [key, value] of Object.entries(defaults)) fields[key] ||= value;
    fields.status ||= 'signed';
    return data(await inTransaction(async (db) => {
      fields[kind === 'sale' ? 'buyer_id' : 'tenant_id'] = await newCustomer(fields, kind, db);
      const contractNumber = await nextCode(db, config.table, 'contract_number', yearPrefix(config.prefix, true));
      const contract = await insert(config.table, { ...fields, contract_number: contractNumber, created_at: new Date() }, db);
      const id = number(contract.id);
      if (kind === 'sale') await writeInstallments(body, id, db);
      return singleContract(kind, id, db);
    }), 201);
  }
  if (!rawId) return null;
  const id = intId(rawId);
  if (request.method === 'GET') return data(await singleContract(kind, id));
  if (request.method === 'PUT') {
    const body = await bodyObject(request);
    const fields = pick(body, config.fields);
    for (const field of ['tenant_name', 'tenant_phone', 'tenant_id_passport', 'seller_name', 'buyer_name']) {
      if (typeof fields[field] === 'string') fields[field] = fields[field].trim();
    }
    return data(await inTransaction(async (db) => {
      await update(config.table, id, fields, db);
      if (kind === 'sale') await writeInstallments(body, id, db);
      return singleContract(kind, id, db);
    }));
  }
  if (request.method === 'DELETE') {
    await inTransaction((db) => remove(config.table, id, db));
    return NextResponse.json({ message: (kind === 'rental' ? 'Rental' : 'Sale') + ' contract deleted' });
  }
  return null;
}

const transactionFields = 'category type amount paid_by customer_id property_id rental_id project_id payment_method reference description receipt_image misc_items date';
const transactionJoins = ' FROM transactions t LEFT JOIN customers c ON c.id=t.customer_id LEFT JOIN properties p ON p.id=t.property_id'
  + ' LEFT JOIN owners o ON o.id=t.owner_id LEFT JOIN owners po ON po.id=p.owner_id'
  + ' LEFT JOIN projects j ON j.id=t.project_id LEFT JOIN projects pj ON pj.id=p.project_id';
const transactionSelect = 'SELECT t.*, c.full_name AS customer_name, p.name AS property_name, p.unit_number,'
  + ' coalesce(o.full_name, po.full_name) AS owner_name, coalesce(j.name, pj.name) AS project_name'
  + transactionJoins;

const activeTransaction = "t.status IS DISTINCT FROM 'cancelled'";
const totalsSql = "count(*)::int AS total, coalesce(sum(t.amount::numeric) FILTER (WHERE t.category='income' AND "
  + activeTransaction + "), 0)::float8 AS income, coalesce(sum(t.amount::numeric) FILTER (WHERE t.category='expense' AND "
  + activeTransaction + "), 0)::float8 AS expenses, coalesce(sum(t.amount::numeric) FILTER (WHERE t.category='owner_payout' AND "
  + activeTransaction + '), 0)::float8 AS payouts';

function transactionTotals(row: Row) {
  const totalIncome = number(row.income);
  const totalExpenses = number(row.expenses);
  return { totalIncome, totalExpenses, totalPayouts: number(row.payouts), netBalance: totalIncome - totalExpenses };
}

async function ledgerOverview() {
  const [row] = await rows('SELECT ' + totalsSql
    + ", count(*) FILTER (WHERE t.category='income' AND " + activeTransaction + ')::int AS income_count'
    + ", count(*) FILTER (WHERE t.category='expense' AND " + activeTransaction + ')::int AS expense_count'
    + ", count(*) FILTER (WHERE t.category='owner_payout' AND " + activeTransaction + ')::int AS payout_count'
    + ', count(*) FILTER (WHERE t.has_tax_invoice AND ' + activeTransaction + ')::int AS invoices'
    + ", count(*) FILTER (WHERE t.status='cancelled')::int AS cancelled FROM transactions t");
  return {
    ...transactionTotals(row),
    counts: { all: number(row.total), income: number(row.income_count), expense: number(row.expense_count),
      payout: number(row.payout_count), invoices: number(row.invoices), cancelled: number(row.cancelled) },
  };
}

async function ledger(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const filters: Filters = { where: [], values: [] };
  const category = q.get('view');
  if (category === 'cancelled') filters.where.push("t.status = 'cancelled'");
  else if (category) {
    filters.where.push(activeTransaction);
    if (category === 'tax_invoices') filters.where.push('t.has_tax_invoice IS TRUE');
    else addFilter(filters, 't.category = ?', category);
  }
  const method = q.get('paymentMethod');
  if (method) addFilter(filters, "coalesce(nullif(t.payment_method, ''), 'cash') = ?", method);
  const search = q.get('search')?.trim();
  if (search) {
    const matches = ['t.transaction_no', 't.paid_by', 'c.full_name', 'p.name', 'coalesce(o.full_name, po.full_name)',
      'coalesce(j.name, pj.name)', 't.reference', 't.description', 't.tax_invoice_no'];
    addFilter(filters, '(' + matches.map((field) => "strpos(lower(coalesce(" + field + ",'')), lower(?)) > 0").join(' OR ') + ')', search);
  }
  for (const [key, operator] of [['from', '>='], ['until', '<']]) {
    const date = q.get(key);
    if (!date) continue;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(date) || !Number.isFinite(Date.parse(date))) {
      fail(422, 'Invalid transaction date');
    }
    addFilter(filters, "t.date " + operator + " (?::timestamptz AT TIME ZONE 'UTC')", date);
  }
  const { page, pageSize } = pageDetails(q, false, true);
  const limit = filters.values.length + 1;
  if (q.get('export') === '1') {
    const cursor = q.get('before');
    if (cursor) addFilter(filters, 't.id < ?', intId(cursor));
    const result = await rows(transactionSelect + whereSql(filters) + ' ORDER BY t.id DESC LIMIT $' + (filters.values.length + 1),
      [...filters.values, pageSize + 1]);
    const items = result.slice(0, pageSize);
    return data({ items: items.map(transactionOutput), nextCursor: result.length > pageSize ? items.at(-1)?.id : null });
  }

  const sort = q.get('sort');
  const order = sort === 'amount_asc' ? 't.amount ASC, ' : sort === 'amount_desc' ? 't.amount DESC, ' : '';
  const where = whereSql(filters);
  const [records, overview, count] = await Promise.all([
    rows(transactionSelect + where + ' ORDER BY ' + order + 't.date DESC, t.id DESC LIMIT $' + limit + ' OFFSET $' + (limit + 1),
      [...filters.values, pageSize, ((page ?? 1) - 1) * pageSize]),
    ledgerOverview(),
    filters.where.length ? rows('SELECT count(*)::int AS total' + (search ? transactionJoins : ' FROM transactions t')
      + where, filters.values).then(([row]) => number(row.total)) : null,
  ]);
  return data({ items: records.map(transactionOutput), total: count ?? overview.counts.all, overview });
}

function transactionOutput(row: Row) {
  return {
    ...toClient(row), paidBy: row.paid_by || row.customer_name || row.owner_name || '',
    paymentMethod: row.payment_method || 'cash', reference: row.reference || '',
    description: row.description || '', receiptImage: row.receipt_image || '', miscItems: row.misc_items || [],
    hasTaxInvoice: row.has_tax_invoice || false, status: row.status || 'active', cancelReason: row.cancel_reason || '',
    createdAt: row.created_at || '', updatedAt: row.updated_at || '',
  };
}

async function singleTransaction(id: number, db?: Database) {
  const [row] = await rows(transactionSelect + ' WHERE t.id=$1', [id], db);
  if (!row) fail(404, 'Transaction not found');
  return transactionOutput(row);
}

export async function transactionRoute(request: NextRequest, args: string[]) {
  const [rawId, action, extra] = args;
  if (extra) return null;
  if (rawId === 'ledger' && !action && request.method === 'GET') return ledger(request);
  if (!rawId && request.method === 'GET') {
    const q = request.nextUrl.searchParams;
    const filters: Filters = { where: [], values: [] };
    for (const [key, field] of Object.entries({
      category: 'category', type: 'type', status: 'status', projectId: 'project_id', customerId: 'customer_id',
      ownerId: 'owner_id', propertyId: 'property_id',
    })) {
      const value = q.get(key);
      if (value) addFilter(filters, 't.' + field + ' = ?', key.endsWith('Id') ? intId(value) : value);
    }
    addSearch(filters, ['t.transaction_no', 't.paid_by', 't.reference', 't.description', 't.tax_invoice_no',
      'c.full_name', 'p.name', 'o.full_name', 'po.full_name', 'j.name', 'pj.name'], q);
    const ordered = transactionSelect + whereSql(filters) + ' ORDER BY t.date DESC, t.id DESC';
    const { page, pageSize } = pageDetails(q);
    if (page) {
      const limit = filters.values.length + 1;
      const [records, [total]] = await Promise.all([
        rows(ordered + ' LIMIT $' + limit + ' OFFSET $' + (limit + 1), [...filters.values, pageSize, (page - 1) * pageSize]),
        rows('SELECT ' + totalsSql + (q.get('search')?.trim() ? transactionJoins : ' FROM transactions t') + whereSql(filters), filters.values),
      ]);
      return NextResponse.json({ data: records.map(transactionOutput), total: total.total, page, pageSize, summary: transactionTotals(total) });
    }
    const records = await rows(ordered, filters.values);
    const active = records.filter((row) => row.status !== 'cancelled');
    const sum = (category: string) => active.reduce((total, row) => total + (row.category === category ? number(row.amount) : 0), 0);
    const income = sum('income');
    const expenses = sum('expense');
    return NextResponse.json({
      ...listPayload(records.map(transactionOutput), q),
      summary: { totalIncome: income, totalExpenses: expenses, totalPayouts: sum('owner_payout'), netBalance: income - expenses },
    });
  }
  if ((!rawId || rawId === 'owner-payment' && !action) && request.method === 'POST') {
    const body = await bodyObject(request);
    const isPayout = rawId === 'owner-payment';
    const amount = numeric(body.amount, 'amount');
    if (amount < 0) fail(422, 'Amount must be non-negative');
    return data(await inTransaction(async (db) => {
      const fields = pick(body, isPayout ? 'owner_id property_id project_id payment_method description date' : transactionFields);
      const transactionNumber = await nextCode(db, 'transactions', 'transaction_no', yearPrefix('TRX'));
      if (isPayout) {
        const owner = await find('owners', intId(String(fields.owner_id)), db);
        const rate = number(body.commissionRate);
        if (rate < 0 || rate > 100) fail(422, 'Invalid commission rate');
        const commission = amount * rate / 100;
        Object.assign(fields, {
          category: 'owner_payout', type: 'owner_settlement', paid_by: owner.full_name,
          description: fields.description || 'Rental revenue payout to landlord ' + owner.full_name,
          payment_method: fields.payment_method || 'bank_transfer',
          commission_rate: rate, commission_amount: commission, net_amount: amount - commission,
        });
      } else {
        requiredText(fields.category, 'Category');
        requiredText(fields.type, 'Type');
        fields.payment_method ||= 'cash';
        if (fields.misc_items != null) {
          if (!Array.isArray(fields.misc_items)) fail(422, 'Invalid transaction items');
          fields.misc_items = JSON.stringify(fields.misc_items);
        }
      }
      const row = await insert('transactions', {
        ...fields, amount, date: fields.date ?? new Date(), transaction_no: transactionNumber, status: 'active', created_at: new Date(),
      }, db);
      return singleTransaction(number(row.id), db);
    }), 201);
  }
  if (!rawId) return null;
  const id = intId(rawId);
  if (!action && request.method === 'GET') return data(await singleTransaction(id));
  if (action === 'cancel' && request.method === 'PATCH') {
    const body = await bodyObject(request);
    const reason = requiredText(body.cancelReason, 'Reason').trim();
    if (reason.length < 2) fail(422, 'A cancellation reason is required');
    return data(await inTransaction(async (db) => {
      await update('transactions', id, { status: 'cancelled', cancelled_at: new Date(), cancel_reason: reason }, db);
      return singleTransaction(id, db);
    }));
  }
  if (action === 'tax-invoice' && request.method === 'POST') {
    const body = await bodyObject(request);
    return data(await inTransaction(async (db) => {
      const transaction = await find('transactions', id, db, true);
      if (transaction.tax_invoice_no) return singleTransaction(id, db);
      const discount = body.discount == null ? 0 : numeric(body.discount, 'discount');
      const rate = body.taxRate == null ? 5 : numeric(body.taxRate, 'tax rate');
      if (discount < 0 || rate < 0 || rate > 100) fail(422, 'Invalid invoice discount or tax rate');
      const [amounts] = await rows(
        'WITH invoice AS (SELECT round(greatest(0, $1::numeric - $2::numeric), 3) AS net),'
        + ' amounts AS (SELECT net, round(net * $3::numeric / 100, 3) AS vat FROM invoice)'
        + ' SELECT net::float8 AS before_tax, vat::float8, (net + vat)::float8 AS after_tax FROM amounts',
        [transaction.amount, discount, rate], db,
      );
      const invoice = await nextCode(db, 'transactions', 'tax_invoice_no', yearPrefix('INV'));
      await update('transactions', id, {
        has_tax_invoice: true, tax_invoice_no: invoice, tax_rate: rate, vat_amount: amounts.vat, net_before_tax: amounts.before_tax,
        net_after_tax: amounts.after_tax, owner_tax_no: body.ownerTaxNumber ?? null, tenant_tax_no: body.tenantTaxNumber ?? null,
      }, db);
      return singleTransaction(id, db);
    }));
  }
  return null;
}
