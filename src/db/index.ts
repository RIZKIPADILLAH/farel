import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _appDb: NodePgDatabase<typeof schema> | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: false,
    });

    global._postgresPool.on('error', (err: Error & { code?: string }) => {
      const msg = String(err?.message || '');
      const code = String(err?.code || '');
      const isTransientIdleDrop =
        msg.includes('Connection terminated unexpectedly') ||
        msg.includes('terminating connection') ||
        code === '57P01' ||
        code === '57P02' ||
        code === '57P03' ||
        code === 'ECONNRESET' ||
        code === 'EPIPE' ||
        code === 'ETIMEDOUT';
      if (isTransientIdleDrop) {
        return;
      }
      console.warn('SQL pool idle client warning:', msg || code);
    });
  }
  return global._postgresPool;
};

function getOrCreateDb(): NodePgDatabase<typeof schema> {
  if (!global._appDb) {
    const pool = createPool();
    global._appDb = drizzle(pool, { schema });
  }
  return global._appDb;
}

export async function ensureDbReady(): Promise<void> {
  // Cloud SQL PostgreSQL schema is managed via Drizzle Kit
}

export const db: NodePgDatabase<typeof schema> = getOrCreateDb();
export { schema };
