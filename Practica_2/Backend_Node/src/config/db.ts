import { Pool } from 'pg';

const db = new Pool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: parseInt(process.env.DB_PORT || '5432', 10),
  ssl: {
    rejectUnauthorized: false
  },
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

db.on('connect', () => {
  console.log('PostgreSQL database connected successfully');
});

db.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

export default db;
