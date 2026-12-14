// Every run gets its own brand-new database, so no existing data is ever reset.
const { execSync } = require('child_process');

module.exports = async () => {
  require('dotenv').config({ quiet: true });
  if (!process.env.TEST_DATABASE_URL) throw new Error('Set TEST_DATABASE_URL in .env');
  const url = new URL(process.env.TEST_DATABASE_URL);
  url.pathname = `${url.pathname}_run_${Date.now()}`;
  process.env.DATABASE_URL = url.toString();
  process.env.SEED_DEMO = 'false';
  // Remembered for teardown, which removes only the database created here.
  globalThis.__RUN_DATABASE__ = url.toString();
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
  execSync('npx ts-node prisma/seed.ts', { stdio: 'inherit', env: process.env });
};
