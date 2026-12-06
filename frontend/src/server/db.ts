import { Pool, types, type PoolClient } from 'pg';
import { attachDatabasePool } from '@vercel/functions';

let pool: Pool | undefined;

export function database() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL is required');
    pool = new Pool({
      connectionString,
      enableChannelBinding: true,
      types: { getTypeParser: (oid, format) => oid === 1082 && format !== 'binary' ? (date: string) => date : types.getTypeParser(oid, format) },
      max: 4,
      idleTimeoutMillis: 5_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 18_000,
      application_name: 'telal-vercel',
    });
    pool.on('error', (error) => console.error('Unexpected idle database connection error', error.name));
    if (process.env.VERCEL) attachDatabasePool(pool);
  }
  return pool;
}

export async function inTransaction<T>(run: (client: PoolClient) => Promise<T>) {
  const client = await database().connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
