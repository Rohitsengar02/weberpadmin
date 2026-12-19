import { Pool, QueryResult, QueryResultRow } from 'pg';
import { neon, Pool as NeonPool } from '@neondatabase/serverless';

const useNeonProxy = process.env.POSTGRES_TRANSPORT === 'neon-websocket';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required');

declare global {
  // eslint-disable-next-line no-var
  var __pgPool: Pool | undefined;
}

// Neon implements the node-postgres Pool API with its own overload declarations.
const PoolDriver = useNeonProxy ? (NeonPool as unknown as typeof Pool) : Pool;

// Next.js may load the database module separately for each route.
const existingPool = globalThis.__pgPool;
export const pool = existingPool ?? new PoolDriver({
  connectionString,
  options: process.env.POSTGRES_READ_ONLY === "1" ? "-c default_transaction_read_only=on" : undefined,
  ssl: useNeonProxy ? undefined : {
    rejectUnauthorized: false
  },
  max: 12,
  idleTimeoutMillis: 90000,
  keepAlive: true,
  connectionTimeoutMillis: 10000,
});

globalThis.__pgPool = pool;
if (!existingPool) pool.on('error', (error) => console.warn('PostgreSQL idle connection closed', error.message));

// A one-shot Neon read avoids the TCP/TLS/Postgres handshake on cold starts.
// Keep transactional work and explicit session settings on the normal pool.
const http = !process.env.POSTGRES_TRANSPORT && process.env.POSTGRES_READ_ONLY !== '1'
  && URL.canParse(connectionString) && new URL(connectionString).hostname.endsWith('.neon.tech')
  ? neon(connectionString, { fullResults: true }) : null;

// Batch independent SELECTs into a single HTTP round trip for Neon. Other
// PostgreSQL deployments use their existing pool, as do explicit transport modes.
export async function readBatch(statements: string[]) {
  if (http) {
    try {
      return await http.transaction(statements.map(sql => http.query(sql)), {
        readOnly: true, fullResults: true,
        fetchOptions: { cache: 'no-store', signal: AbortSignal.timeout(6000) }
      });
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code) throw error;
    }
  }
  return Promise.all(statements.map(text => query(text)));
}

export async function readQuery(text: string, values: unknown[] = []) {
  if (http) {
    try {
      return await http.query(text, values, { fetchOptions: { cache: 'no-store', signal: AbortSignal.timeout(4000) } });
    } catch (error) {
      // SQL errors must propagate. Only retry connection failures on the pool.
      if (error instanceof Error && 'code' in error && error.code) throw error;
    }
  }
  return query(text, values);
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
