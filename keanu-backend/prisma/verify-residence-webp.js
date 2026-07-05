const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

(async () => {
  const units = await p.unit.findMany({
    select: { id: true, unitNumber: true, floorPlanUrl: true, imageUrls: true },
  });
  let bad = 0;
  for (const u of units) {
    const s = JSON.stringify(u.imageUrls || '') + (u.floorPlanUrl || '');
    if (/\.(jpg|jpeg|png)\b/i.test(s)) {
      bad++;
      console.log('STILL OLD:', u.unitNumber, '->', u.floorPlanUrl, JSON.stringify(u.imageUrls));
    }
  }
  console.log(`\nUnits with leftover .jpg/.jpeg/.png paths: ${bad} / ${units.length}`);
  await p.$disconnect();
})();
