// Перед тестами: створює окрему тестову БД та накочує міграції. Основна БД ecommerce_db не змінюється.
import { execSync } from 'node:child_process';
import pg from 'pg';

export default async function globalSetup() {
  process.env.DB_NAME = process.env.TEST_DB_NAME ?? 'ecommerce_test';
  const admin = new pg.Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    user: process.env.DB_USER ?? 'postgres',
    password: process.env.DB_PASSWORD ?? 'postgres',
    database: 'postgres',
  });
  await admin.connect();
  const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [process.env.DB_NAME]);
  if (exists.rowCount === 0) {
    await admin.query(`CREATE DATABASE "${process.env.DB_NAME}"`);
  }
  await admin.end();
  execSync('npm run migration:run', { stdio: 'pipe', env: process.env });
}
