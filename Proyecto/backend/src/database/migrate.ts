import fs from 'node:fs/promises';
import path from 'node:path';
import { closePool, pool } from './pool';
import { env } from '../config/env';

async function migrate(): Promise<void> {
  const migrationsDirectory = path.join(__dirname, 'migrations');
  const schema = env.DB_SCHEMA;
  const files = (await fs.readdir(migrationsDirectory))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    for (const file of files) {
      const version = file.replace(/\.sql$/, '');
      if (schema !== 'public') {
        await client.query(`CREATE SCHEMA IF NOT EXISTS ${schema}`);
      }
      await client.query(`
        CREATE TABLE IF NOT EXISTS ${schema}.schema_migrations (
          version VARCHAR(100) PRIMARY KEY,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      const applied = await client.query(
        `SELECT 1 FROM ${schema}.schema_migrations WHERE version = $1`,
        [version]
      );

      if ((applied.rowCount ?? 0) > 0) {
        continue;
      }

      let sql = await fs.readFile(path.join(migrationsDirectory, file), 'utf8');
      sql = sql.replaceAll('semi_social_i2', schema);
      if (schema === 'public') {
        sql = sql.replace(/^CREATE SCHEMA IF NOT EXISTS public;\s*/m, '');
      }
      await client.query(sql);
      await client.query(
        `INSERT INTO ${schema}.schema_migrations (version) VALUES ($1)`,
        [version]
      );
      console.log(`Migracion aplicada: ${version}`);
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await closePool();
  }
}

migrate().catch((error: unknown) => {
  console.error('No se pudieron aplicar las migraciones:', error);
  process.exitCode = 1;
});
