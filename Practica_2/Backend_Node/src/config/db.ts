import { Pool } from 'pg';

const cleanEnv = (val?: string): string => {
  if (!val) return '';
  return val.trim().replace(/^["']|["']$/g, '');
};

const host = cleanEnv(process.env.DB_HOST) || 'localhost';
const user = cleanEnv(process.env.DB_USER) || 'postgres';
const password = cleanEnv(process.env.DB_PASSWORD);
const database = cleanEnv(process.env.DB_NAME) || 'postgres';
const port = parseInt(cleanEnv(process.env.DB_PORT) || '5432', 10);

console.log(`[Database Config] Host: ${host}, User: ${user}, DB: ${database}, Port: ${port}`);

const db = new Pool({
  host,
  user,
  password,
  database,
  port,
  ssl: {
    rejectUnauthorized: false
  },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

db.on('error', (err) => {
  console.error('[Database Error] Unexpected error on idle PostgreSQL client', err);
});

export const testDbConnection = async (): Promise<void> => {
  try {
    const res = await db.query('SELECT NOW() as current_time');
    console.log(`[Database Connected] PostgreSQL connected successfully! DB Time: ${res.rows[0].current_time}`);

    // Create tables if not exist
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
          id BIGSERIAL PRIMARY KEY,
          username VARCHAR(100) UNIQUE NOT NULL,
          email VARCHAR(255) UNIQUE NOT NULL,
          password_md5 CHAR(32) NOT NULL,
          profile_photo_url TEXT,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS tasks (
          id BIGSERIAL PRIMARY KEY,
          user_id BIGINT NOT NULL,
          title VARCHAR(255) NOT NULL,
          description TEXT,
          completed BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_tasks_user
              FOREIGN KEY (user_id)
              REFERENCES users(id)
              ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS files (
          id BIGSERIAL PRIMARY KEY,
          user_id BIGINT NOT NULL,
          filename VARCHAR(255) NOT NULL,
          original_name VARCHAR(255) NOT NULL,
          file_type VARCHAR(100) NOT NULL,
          file_url TEXT NOT NULL,
          file_size BIGINT DEFAULT 0,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT fk_files_user
              FOREIGN KEY (user_id)
              REFERENCES users(id)
              ON DELETE CASCADE
      );
    `);
    console.log(`[Database Schema] Tables verified / created successfully.`);
  } catch (err: any) {
    console.error(`[Database Auth/Connection Error]: ${err.message}`);
  }
};

export default db;

