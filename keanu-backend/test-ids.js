const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ datasources: { db: { url: "postgresql://postgres:1234567@localhost:5432/keanu_db?schema=public" } } });

async function main() {
  const reservations = await prisma.reservation.findMany({
    include: { unit: true }
  });
  console.log(JSON.stringify(reservations.map(r => ({ resId: r.id, unitId: r.unitId, unitNumber: r.unit.unitNumber })), null, 2));
}

main().catch(console.error).finally(() => prisma.$disconnect());
