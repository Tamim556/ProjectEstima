const { PrismaClient } = require('@prisma/client');

module.exports = async () => {
  if (!globalThis.__RUN_DATABASE__) return;
  const url = new URL(globalThis.__RUN_DATABASE__);
  const name = url.pathname.slice(1);
  if (!/_run_\d+$/.test(name)) return;
  url.pathname = '/postgres';
  const prisma = new PrismaClient({ datasources: { db: { url: url.toString() } } });
  try {
    await prisma.$executeRawUnsafe(`DROP DATABASE "${name}" WITH (FORCE)`);
  } finally {
    await prisma.$disconnect();
  }
};
