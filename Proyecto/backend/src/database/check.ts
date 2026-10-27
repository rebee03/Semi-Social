import { closePool, query } from './pool';

async function check(): Promise<void> {
  const result = await query<{ now: string; database: string }>(
    'SELECT NOW()::text AS now, current_database() AS database'
  );
  console.log(JSON.stringify(result.rows[0]));
  await closePool();
}

check().catch(async (error: unknown) => {
  console.error('No se pudo comprobar la base de datos:', error);
  await closePool();
  process.exitCode = 1;
});
