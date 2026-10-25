import { closePool, query } from '../src/database/pool';
import { env } from '../src/config/env';

async function smoke(): Promise<void> {
  const tables = await query<{ table_name: string }>(
    `SELECT table_name
     FROM information_schema.tables
     WHERE table_schema = $1
     ORDER BY table_name`,
    [env.DB_SCHEMA]
  );

  const required = [
    'users',
    'friend_requests',
    'friendships',
    'posts',
    'comments',
    'conversations',
    'messages'
  ];
  const available = new Set(tables.rows.map((row) => row.table_name));
  const missing = required.filter((table) => !available.has(table));

  if (missing.length > 0) {
    throw new Error(`Faltan tablas: ${missing.join(', ')}`);
  }

  const connection = await query<{ current_database: string; schema_name: string }>(
    `SELECT current_database(), current_schema() AS schema_name`
  );
  console.log(JSON.stringify({
    status: 'ok',
    database: connection.rows[0].current_database,
    schema: env.DB_SCHEMA,
    tables: required.length
  }));
}

smoke()
  .catch((error: unknown) => {
    console.error('Smoke test fallido:', error);
    process.exitCode = 1;
  })
  .finally(() => closePool());
