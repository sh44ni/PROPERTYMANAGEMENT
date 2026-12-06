import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { Client } from 'pg';

const source = process.argv[2];
const target = process.env.DATABASE_URL_DIRECT;
if (!source || !target) {
  console.error('Usage: DATABASE_URL_DIRECT=<direct URL> node scripts/import-sqlite.mjs <sqlite snapshot>');
  process.exit(2);
}
if (new URL(target).hostname.includes('-pooler')) {
  console.error('Use the direct Neon connection for a database import.');
  process.exit(2);
}

// Parent records precede their dependents. Alembic's own revision row is in the baseline.
const tables = [
  'users', 'owners', 'customers', 'projects', 'properties',
  'project_progress_updates', 'project_documents', 'documents', 'rentals',
  'rental_contracts', 'sale_contracts', 'sale_contract_installments',
  'sale_contract_attachments', 'transactions',
];
const quote = (identifier) => '"' + identifier.replaceAll('"', '""') + '"';
const expected = new Set(['alembic_version', ...tables]);
const sqlite = new DatabaseSync(source, { readOnly: true });
const postgres = new Client({
  connectionString: target,
  connectionTimeoutMillis: 12_000,
  enableChannelBinding: true,
  application_name: 'telal-sqlite-import',
});
let currentTable = 'schema';
try {
  const integrity = sqlite.prepare('PRAGMA integrity_check').all();
  if (integrity.length !== 1 || Object.values(integrity[0])[0] !== 'ok') {
    throw new Error('Source integrity check failed.');
  }
  const foreignKeyErrors = sqlite.prepare('PRAGMA foreign_key_check').all();
  if (foreignKeyErrors.length) {
    const details = Object.entries(Object.groupBy(foreignKeyErrors, (entry) => entry.table))
      .map(([table, entries]) => table + '=' + entries.length);
    throw new Error('Source foreign key failures: ' + details.join(', '));
  }
  const sourceTables = sqlite.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all();
  const unknown = sourceTables.filter(({ name }) => !expected.has(name));
  if (unknown.length) throw new Error('Unmapped source tables: ' + unknown.map(({ name }) => name).join(', '));
  for (const table of tables) {
    if (!sourceTables.some(({ name }) => name === table)) throw new Error('Source table missing: ' + table);
  }

  await postgres.connect();
  await postgres.query('BEGIN');
  await postgres.query("SET LOCAL TIME ZONE 'UTC'");
  await postgres.query("SELECT pg_advisory_xact_lock(hashtext('telal:sqlite-import'))");
  const destination = await postgres.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
  if (destination.rowCount !== 0) throw new Error('Import requires an empty target database.');
  const schema = await readFile(new URL('../db/001-legacy-schema.sql', import.meta.url), 'utf8');
  const serverlessSchema = await readFile(new URL('../db/002-serverless.sql', import.meta.url), 'utf8');
  await postgres.query(schema.replace(/^BEGIN;\s*$/m, '').replace(/^COMMIT;\s*$/m, ''));

  await postgres.query(serverlessSchema);

  const summary = {};
  for (const table of tables) {
    currentTable = table;
    const incoming = sqlite.prepare('PRAGMA table_info(' + quote(table) + ')').all().map(({ name }) => name);
    const fields = await postgres.query(
      'SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2',
      ['public', table],
    );
    const targetTypes = new Map(fields.rows.map(({ column_name, data_type }) => [column_name, data_type]));
    const unmappedColumns = incoming.filter((name) => !targetTypes.has(name));
    if (unmappedColumns.length) throw new Error('Unmapped source columns: ' + unmappedColumns.join(', '));

    const names = incoming.map(quote).join(', ');
    const command = 'INSERT INTO ' + quote(table) + ' (' + names + ') VALUES ';
    const chunkSize = Math.min(250, Math.floor(50000 / incoming.length));
    let batch = [];
    const flush = async () => {
      if (!batch.length) return;
      const placeholders = batch.map((values, row) => '(' + values
        .map((_, column) => '$' + (row * incoming.length + column + 1)).join(', ') + ')');
      await postgres.query(command + placeholders.join(', '), batch.flat());
      batch = [];
    };
    let count = 0;
    for (const record of sqlite.prepare('SELECT ' + names + ' FROM ' + quote(table)).iterate()) {
      const values = incoming.map((key) => {
        const value = record[key];
        if (value === null) return null;
        const type = targetTypes.get(key);
        if (type === 'boolean') {
          if (value !== 0 && value !== 1) throw new Error('Unexpected SQLite boolean in column ' + key);
          return value === 1;
        }
        if (type === 'json' || type === 'jsonb') {
          JSON.parse(value);
        }
        return value;
      });
      batch.push(values);
      count += 1;
      if (batch.length === chunkSize) await flush();
    }
    await flush();
    const verified = await postgres.query('SELECT count(*)::int AS count, max(id) AS maximum FROM ' + quote(table));
    if (verified.rows[0].count !== count) throw new Error('PostgreSQL row count differs.');
    await postgres.query('SELECT setval(pg_get_serial_sequence($1, $2), $3, $4)', [
      'public.' + table, 'id', verified.rows[0].maximum ?? 1, count > 0,
    ]);
    summary[table] = count;
  }
  for (const [table, column] of [['transactions','amount'], ['rentals','monthly_rent'], ['rental_contracts','monthly_rent'], ['sale_contracts','total_price']]) {
    currentTable = table;
    const sql = 'SELECT coalesce(sum(' + quote(column) + '), 0) AS sum FROM ' + quote(table);
    const before = Number(sqlite.prepare(sql).get().sum);
    const after = Number((await postgres.query(sql)).rows[0].sum);
    if (Math.abs(before - after) > 0.0001) throw new Error('Financial total differs in ' + column);
  }
  await postgres.query('COMMIT');
  console.log(JSON.stringify(summary, null, 2));
} catch (error) {
  await postgres.query('ROLLBACK').catch(() => {});
  // PostgreSQL/Pg errors can include values from existing records.
  console.error('Import failed at ' + currentTable + ': ' + (error.code ?? error.message));
  process.exitCode = 1;
} finally {
  sqlite.close();
  await postgres.end().catch(() => {});
}
