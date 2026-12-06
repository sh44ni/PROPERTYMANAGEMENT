import type { Pool, PoolClient } from 'pg';
import { database } from './db';
import { fail, intId } from './http';

export type Database = Pool | PoolClient;
export type Row = Record<string, unknown>;
export type Fields = Record<string, unknown>;
export type Table = 'customers' | 'owners' | 'projects' | 'properties' | 'rentals' | 'rental_contracts'
  | 'sale_contracts' | 'sale_contract_installments' | 'sale_contract_attachments'
  | 'project_documents' | 'project_progress_updates' | 'documents' | 'transactions' | 'storage_uploads';

const aliases: Record<string, string> = {
  landlord_pobox: 'landlordPOBox',
  landlord_cr: 'landlordCR',
  buyer_cr: 'buyerCR',
  tenant_cr: 'tenantCR',
  seller_cr: 'sellerCR',
};

export function identifier(name: string) {
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error('Invalid SQL identifier');
  return '"' + name + '"';
}

function camel(name: string) {
  return aliases[name] ?? name.replace(/_([a-z0-9])/g, (_, first: string) => first.toUpperCase());
}

export function dateOnly(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return typeof value === 'string' ? value.split('T')[0] : null;
}

export function parseList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string' || !value.length) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

export function numeric(value: unknown, name: string) {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(422, 'Invalid ' + name);
  return value;
}

export function requiredText(value: unknown, name: string) {
  if (typeof value !== 'string' || !value.trim()) fail(422, name + ' is required');
  return value;
}

export function textValue(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

export function businessDate() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: process.env.TELAL_BUSINESS_TIME_ZONE || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date());
}

export function countDays(from: unknown, until = businessDate()) {
  const start = dateOnly(from);
  return start ? Math.floor((Date.parse(until) - Date.parse(start)) / 86_400_000) : 0;
}

export function toClient(row: Row): Row {
  return Object.fromEntries(Object.entries(row).map(([name, value]) => [camel(name), value]));
}

export function pick(body: Row, columns: string, acceptSnakeCase = false) {
  const result: Fields = {};
  for (const column of columns.split(/\s+/).filter(Boolean)) {
    const name = camel(column);
    const input = Object.hasOwn(body, name) ? name : acceptSnakeCase && Object.hasOwn(body, column) ? column : null;
    if (input !== null) result[column] = body[input];
  }
  return result;
}

export async function rows(sql: string, values: unknown[] = [], executor: Database = database()) {
  return (await executor.query<Row>(sql, values)).rows;
}

export async function find(table: Table, id: number, executor: Database = database(), lock = false) {
  const [row] = await rows('SELECT * FROM ' + identifier(table) + ' WHERE id = $1' + (lock ? ' FOR UPDATE' : ''), [id], executor);
  if (!row) fail(404, 'Record not found');
  return row;
}

export async function insert(table: Table, fields: Fields, executor: Database) {
  const entries = Object.entries(fields);
  const columns = entries.map(([name]) => identifier(name)).join(', ');
  const placeholders = entries.map((_, index) => '$' + (index + 1)).join(', ');
  const [row] = await rows('INSERT INTO ' + identifier(table) + ' (' + columns + ') VALUES (' + placeholders + ') RETURNING *',
    entries.map(([, value]) => value), executor);
  return row;
}

export async function update(table: Table, id: number, fields: Fields, executor: Database, stamp = true) {
  const entries = Object.entries(fields);
  const setters = entries.map(([name], index) => identifier(name) + ' = $' + (index + 2));
  if (stamp) setters.push('updated_at = now()');
  if (!setters.length) return find(table, id, executor);
  const [row] = await rows('UPDATE ' + identifier(table) + ' SET ' + setters.join(', ') + ' WHERE id = $1 RETURNING *',
    [id, ...entries.map(([, value]) => value)], executor);
  if (!row) fail(404, 'Record not found');
  return row;
}

export async function remove(table: Table, id: number, executor: Database) {
  const result = await executor.query('DELETE FROM ' + identifier(table) + ' WHERE id = $1', [id]);
  if (!result.rowCount) fail(404, 'Record not found');
}

export async function nextCode(executor: PoolClient, table: Table, column: string, prefix: string) {
  await executor.query('SELECT pg_advisory_xact_lock(hashtext($1))', ['telal:' + table + ':' + column + ':' + prefix]);
  const field = identifier(column);
  const [row] = await rows('SELECT max(substring(' + field + ' from length($1) + 1)::numeric) AS maximum FROM '
    + identifier(table) + ' WHERE ' + field + ' LIKE $1 || \'%\' AND substring(' + field
    + ' from length($1) + 1) ~ \'^[0-9]+$\'', [prefix], executor);
  return prefix + (BigInt(String(row.maximum ?? 0)) + BigInt(1)).toString().padStart(4, '0');
}

export function yearPrefix(prefix: string, fullYear = false) {
  const year = businessDate().slice(0, 4);
  return prefix + '-' + (fullYear ? year + '-' : year.slice(2));
}

export interface Filters {
  where: string[];
  values: unknown[];
}

export function addFilter(filters: Filters, sql: string, value: unknown) {
  filters.values.push(value);
  filters.where.push(sql.replaceAll('?', '$' + filters.values.length));
}

export function addSearch(filters: Filters, columns: string[], query: URLSearchParams) {
  const search = query.get('search')?.trim();
  if (search) addFilter(filters, '(' + columns.map((column) => column + ' ILIKE ?').join(' OR ') + ')', '%' + search + '%');
}

export function whereSql(filters: Filters) {
  return filters.where.length ? ' WHERE ' + filters.where.join(' AND ') : '';
}

export function pageDetails(query: URLSearchParams, aliases = false, always = false) {
  const rawPage = query.get('page');
  const rawSize = (aliases ? query.get('per_page') || query.get('limit') : null) || query.get('page_size');
  const page = rawPage || (always || aliases && rawSize ? '1' : null);
  const limit = rawSize ? intId(rawSize, 'page size') : 50;
  if (limit > 200) fail(422, 'Page size must be at most 200');
  return { page: page ? intId(page, 'page') : null, pageSize: limit };
}

export function listPayload(items: unknown[], query: URLSearchParams, options?: { always?: boolean; aliases?: boolean }) {
  const { page, pageSize } = pageDetails(query, options?.aliases, options?.always);
  return page ? { data: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize }
    : { data: items, total: items.length };
}
