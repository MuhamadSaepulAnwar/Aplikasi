import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

function sanitizeDatabaseUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl.trim().replace(/^['"]|['"]$/g, ''));
    parsed.searchParams.delete('channel_binding');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export const createPool = () => {
  if (!global._postgresPool) {
    const rawUrl = process.env.DATABASE_URL;
    const connectionString = rawUrl ? sanitizeDatabaseUrl(rawUrl) : undefined;
    global._postgresPool = new Pool(
      connectionString
        ? {
            connectionString,
            ssl: /localhost|127\.0\.0\.1/i.test(connectionString)
              ? false
              : { rejectUnauthorized: false },
            max: 10,
            connectionTimeoutMillis: 15000,
          }
        : {
            host: process.env.SQL_HOST,
            user: process.env.SQL_USER,
            password: process.env.SQL_PASSWORD,
            database: process.env.SQL_DB_NAME,
            max: 10,
            connectionTimeoutMillis: 15000,
          }
    );

    global._postgresPool.on('error', (err) => {
      console.error('Unexpected error on idle SQL pool client:', err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();

export const db = drizzle(pool, { schema });
