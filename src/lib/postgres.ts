import { Pool, QueryResult, QueryResultRow } from 'pg';
import { Pool as NeonPool } from '@neondatabase/serverless';

const useNeonProxy = process.env.POSTGRES_TRANSPORT === 'neon-websocket';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required');

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
}

// Neon implements the node-postgres Pool API with its own overload declarations.
const PoolDriver = useNeonProxy ? (NeonPool as unknown as typeof Pool) : Pool;

// Reuse connection pool in dev to prevent connection exhaustion
export const pool = globalThis.__pgPool ?? new PoolDriver({
  connectionString,
  options: process.env.POSTGRES_READ_ONLY === "1" ? "-c default_transaction_read_only=on" : undefined,
  ssl: useNeonProxy ? undefined : {
    rejectUnauthorized: false
  },
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

if (process.env.NODE_ENV !== 'production') {
  globalThis.__pgPool = pool;
}

/**
 * Executes a SQL query with parameter binding
 */
export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  const start = Date.now();
  try {
    const res = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    if (process.env.NODE_ENV !== 'production' && duration > 500) {
      console.warn(`[Slow Query] (${duration}ms):`, text.slice(0, 100));
    }
    return res;
  } catch (error: any) {
    console.error('[PostgreSQL Query Error]:', { text, error: error.message });
    throw error;
  }
}

/**
 * Helper to get a client from the pool for transactions
 */
export async function getClient() {
  const client = await pool.connect();
  return client;
}

export default {
  query,
  pool,
  getClient
};
