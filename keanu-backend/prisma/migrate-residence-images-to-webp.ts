/**
 * Migrate residence image paths in DB from .jpg/.jpeg/.png to .webp.
 * Affects:
 *   - unit.imageUrls   (Json array)
 *   - unit.floorPlanUrl (string)
 *
 * Only paths matching '/images/residences/Residence...' are touched.
 *
 * Usage:
 *   npx ts-node prisma/migrate-residence-images-to-webp.ts          # dry run
 *   npx ts-node prisma/migrate-residence-images-to-webp.ts --apply  # actually write
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const APPLY = process.argv.includes('--apply');

const RESIDENCE_PATTERN =
  /(\/images\/residences\/Residence[^"'`\n]+?)\.(jpg|jpeg|png)(\b|$)/gi;

function rewrite(value: string): string {
  return value.replace(RESIDENCE_PATTERN, (_m, p1) => `${p1}.webp`);
}

function rewriteAny(value: any): { value: any; changed: boolean } {
  if (typeof value === 'string') {
    const next = rewrite(value);
    return { value: next, changed: next !== value };
  }
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map((item) => {
      const r = rewriteAny(item);
      if (r.changed) changed = true;
      return r.value;
    });
    return { value: next, changed };
  }
  if (value && typeof value === 'object') {
    let changed = false;
    const next: any = {};
    for (const [k, v] of Object.entries(value)) {
      const r = rewriteAny(v);
      if (r.changed) changed = true;
      next[k] = r.value;
    }
    return { value: next, changed };
  }
  return { value, changed: false };
}

async function main() {
  console.log(`Mode: ${APPLY ? 'APPLY (writing changes)' : 'DRY RUN'}\n`);

  const units = await prisma.unit.findMany({
    select: {
      id: true,
      unitNumber: true,
      floorPlanUrl: true,
      imageUrls: true,
    },
  });

  let unitsChanged = 0;
  let imageReplacements = 0;
  let floorPlanReplacements = 0;

  for (const u of units) {
    const updates: any = {};

    // floorPlanUrl
    if (u.floorPlanUrl) {
      const r = rewriteAny(u.floorPlanUrl);
      if (r.changed) {
        updates.floorPlanUrl = r.value;
        floorPlanReplacements++;
      }
    }

    // imageUrls
    if (u.imageUrls != null) {
      const r = rewriteAny(u.imageUrls);
      if (r.changed) {
        updates.imageUrls = r.value;
        // Count replacements roughly
        const before = JSON.stringify(u.imageUrls);
        const after = JSON.stringify(r.value);
        const matches =
          (before.match(/\.(jpg|jpeg|png)/gi) || []).length -
          (after.match(/\.(jpg|jpeg|png)/gi) || []).length;
        imageReplacements += Math.max(matches, 0);
      }
    }

    if (Object.keys(updates).length > 0) {
      unitsChanged++;
      console.log(`Unit ${u.unitNumber} (${u.id}):`);
      if (updates.floorPlanUrl) {
        console.log(`  floorPlanUrl: ${u.floorPlanUrl}`);
        console.log(`             -> ${updates.floorPlanUrl}`);
      }
      if (updates.imageUrls) {
        console.log(`  imageUrls: ${JSON.stringify(u.imageUrls)}`);
        console.log(`          -> ${JSON.stringify(updates.imageUrls)}`);
      }

      if (APPLY) {
        await prisma.unit.update({
          where: { id: u.id },
          data: updates,
        });
      }
    }
  }

  console.log(`\n=== Summary ===`);
  console.log(`Units affected:           ${unitsChanged}`);
  console.log(`floorPlanUrl rewrites:    ${floorPlanReplacements}`);
  console.log(`imageUrls path rewrites:  ~${imageReplacements}`);
  if (!APPLY) {
    console.log(`\nDry run only. Re-run with --apply to write changes.`);
  } else {
    console.log(`\nChanges written to database.`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
