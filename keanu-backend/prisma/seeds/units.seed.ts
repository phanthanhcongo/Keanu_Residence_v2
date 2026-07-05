import { PrismaClient, UnitStatus } from '@prisma/client';
import { faker } from '@faker-js/faker';
import { randomUUID } from 'crypto';

type Project = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  developer: string;
  location: string | null;
  launchDate: Date;
  launchTime: string;
  timezone: string;
  status: any;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  heroImageUrl: string | null;
  videoUrl: string | null;
  termsUrl: string | null;
  policyUrl: string | null;
  reservationDuration: number;
  depositAmount: any;
  createdAt: Date;
  updatedAt: Date;
};

type Unit = {
  id: string;
  projectId: string;
  unitNumber: string;
  unitType: string;
  floor: number | null;
  size: any;
  bedrooms: number;
  bathrooms: any;
  price: any;
  status: UnitStatus;
  description: string | null;
  floorPlanUrl: string | null;
  imageUrls: any;
  features: any;
  xPosition: number | null;
  yPosition: number | null;
  shortlistCount: number;
  createdAt: Date;
  updatedAt: Date;
};

// ────────────────────────────────────────────────────────────────────
// SOURCE OF TRUTH for residence data.
//
// The hard-coded `unitData` array below is the canonical pricing &
// specification dataset for all 10 residences. It is bundled into the
// build — the app does **not** read any CSV at runtime, so there is no
// CSV file to deploy alongside the code.
//
// Update workflow when the customer sends a new price list:
//   1. Open the latest "Keanu Price List" CSV in this repo's docs/.
//   2. Paste new values (price, land, interior, areas, copy, …) into
//      the matching residence below.
//   3. Commit + redeploy. On boot, DatabaseInitService will reseed
//      empty databases automatically; for an existing DB run
//      `npm run db:seed` to truncate and reapply.
//
// Pricing model
// -------------
//   `price`        = current/opening release price (USD)
//   `launchPrice`  = opening release price (USD) — same value;
//                    the PricingTimeline applies 100% / 105% / 110% /
//                    115% / 142% multipliers at the display layer.
//
// The Decimal columns in Prisma (`price`, `launchPrice`) used to hold
// IDR. They now hold USD. The frontend reads these as USD directly via
// CurrencyContext.formatPrice(amountUSD).
// ────────────────────────────────────────────────────────────────────

const KEY_INCLUSIONS_BASE = [
  'Private swimming pool',
  'Landscaped garden and outdoor terraces',
  'Ocean-view rooftop terrace',
  'Guest suite',
  'Office or study',
  'Outdoor kitchen with integrated BBQ',
  'Dedicated service wing with staff bedroom and ensuite',
  'Wet kitchen and service areas (laundry and storage)',
  'Seamless indoor–outdoor living',
  'High-performance glazing with large sliding openings',
  'Access to estate infrastructure and residential services',
];

function buildKeyInclusions(opts: {
  rooftop: boolean;
  guestSuite: boolean;
  office: boolean;
}): string {
  return KEY_INCLUSIONS_BASE.filter((line) => {
    if (line === 'Ocean-view rooftop terrace') return opts.rooftop;
    if (line === 'Guest suite') return opts.guestSuite;
    if (line === 'Office or study') return opts.office;
    return true;
  }).join('\n');
}

const SERVICE_AREA = [
  'Staff bedroom with ensuite',
  'Separate wet kitchen',
  'Laundry & utility space',
  'Additional storage',
].join('\n');

export async function seedUnits(
  prisma: PrismaClient,
  projects: Project[],
): Promise<Unit[]> {
  console.log('  - Creating units...');

  const units: Unit[] = [];

  // Only seed for Keanu Residences project
  const project = projects.find((p) => p.slug === 'keanu-residences');
  if (!project) {
    console.log(
      '  ⚠️  Keanu Residences project not found, skipping unit seeding',
    );
    return units;
  }

  console.log(`    - Creating units for ${project.name}...`);

  // ────────────────────────────────────────────────────────────────────
  // Residence data — verbatim from the Units sheet.
  // ────────────────────────────────────────────────────────────────────
  const unitData = [
    {
      // Residence One — Type II
      unitNumber: '1',
      unitType: 'Type II',
      bedrooms: 3,
      bathrooms: 7,
      price: 2300000,
      launchPrice: 2300000,
      size: 379,
      status: UnitStatus.AVAILABLE,
      description:
        'Set within a quieter part of the estate, Residence One offers a calmer, more compact expression of Type II living.',
      features: {
        land: 550,
        levels: '2 Storey + Rooftop',
        configuration: '3 BR',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence One is designed around clarity of plan: social spaces open at pool-and-garden level, private rooms sit above, and the rooftop terrace introduces an elevated outdoor retreat. The footprint is more compact, but the living sequence remains complete and resolved.',
        setting:
          'Set within a quieter part of the estate, it looks toward surrounding greenery and rice field, with more distant ocean outlook from the rooftop terrace.',
        distinctiveFeatures:
          '• More compact, highly resolved footprint\n• Quieter internal estate position\n• Layered outlook across greenery, rice field, and ocean',
        keyInclusions: buildKeyInclusions({
          rooftop: true,
          guestSuite: false,
          office: true,
        }),
        groundFloor: 151,
        terrace: 107,
        pool: 60,
        garden: 195,
        upperFloor: 179,
        rooftopArea: 48,
        beds: 3,
        guestSuite: false,
        office: true,
        rooftop: true,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1es6SKym3a2QXQolI-qHu5v6DmtmXGuLW?usp=drive_link',
      },
    },
    {
      // Residence Two — Type I
      unitNumber: '2',
      unitType: 'Type I',
      bedrooms: 3,
      bathrooms: 8,
      price: 2500000,
      launchPrice: 2500000,
      size: 448,
      status: UnitStatus.AVAILABLE,
      description:
        'Set deeper within the estate, Residence Two offers a quieter outlook and a more private rhythm of living.',
      features: {
        land: 670,
        levels: '2 Storey + Rooftop',
        configuration: '3 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Two is shaped around layered privacy: social spaces at garden level, bedrooms above, and rooftop living as a quieter retreat above the estate. A central lightwell draws natural light into the core of the home and reinforces the vertical connection between levels.',
        setting:
          'Set within a calmer internal position, the residence looks primarily to surrounding greenery and landscaped garden, with ocean views from the rooftop terrace.',
        distinctiveFeatures:
          '• Quieter internal estate position\n• Central lightwell bringing depth and daylight\n• Rooftop outlook over greenery toward the ocean',
        keyInclusions: buildKeyInclusions({
          rooftop: true,
          guestSuite: true,
          office: true,
        }),
        groundFloor: 208,
        terrace: 110,
        pool: 80,
        garden: 210,
        upperFloor: 190,
        rooftopArea: 50,
        beds: 4,
        guestSuite: true,
        office: true,
        rooftop: true,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1Cx02isxqzfIsn65rxvfhhlj_ig21cobB?usp=drive_link',
      },
    },
    {
      // Residence Three — Type I
      unitNumber: '3',
      unitType: 'Type I',
      bedrooms: 3,
      bathrooms: 8,
      price: 2650000,
      launchPrice: 2650000,
      size: 448,
      status: UnitStatus.AVAILABLE,
      description:
        'On the front row, Residence Three brings the Type I plan into a stronger relationship with the coastline.',
      features: {
        land: 665,
        levels: '2 Storey + Rooftop',
        configuration: '3 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Three follows the layered Type I arrangement, with social spaces opening toward the pool and garden, private rooms positioned above, and rooftop living adding a final outdoor layer. The central lightwell strengthens openness and daylight through the core of the plan.',
        setting:
          'Its front-row position gives the residence a stronger relationship to the coastline, with ocean outlook from the upper level and rooftop terrace.',
        distinctiveFeatures:
          '• Front-row position\n• Stronger upper-level and rooftop ocean outlook\n• Layered privacy across three levels of living',
        keyInclusions: buildKeyInclusions({
          rooftop: true,
          guestSuite: true,
          office: true,
        }),
        groundFloor: 208,
        terrace: 140,
        pool: 80,
        garden: 196,
        upperFloor: 190,
        rooftopArea: 50,
        beds: 4,
        guestSuite: true,
        office: true,
        rooftop: true,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1qHu-tDBe2smdxK8Z5Cgm65o9-Ly6L5ay?usp=drive_link',
      },
    },
    {
      // Residence Four — Type III
      unitNumber: '4',
      unitType: 'Type III',
      bedrooms: 3,
      bathrooms: 7,
      price: 2700000,
      launchPrice: 2700000,
      size: 286,
      status: UnitStatus.AVAILABLE,
      description:
        'Residence Four is a single-storey beachfront home shaped by breadth, privacy, and direct proximity to the shoreline.',
      features: {
        land: 960,
        levels: 'Single-storey',
        configuration: '3 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Four is organised entirely across one level, allowing social, private, and guest spaces to unfold horizontally. An internal gallery supports continuity through the plan, while the garden and pool extend the living space outward.',
        setting:
          'Positioned on a generous front-row plot, it combines direct proximity to the coastline with a strong sense of planted privacy.',
        distinctiveFeatures:
          '• Single-storey horizontal planning\n• Internal gallery connecting the residence\n• Front-row beachfront plot',
        keyInclusions: buildKeyInclusions({
          rooftop: false,
          guestSuite: true,
          office: false,
        }),
        groundFloor: 286,
        terrace: 183,
        pool: 80,
        garden: 353,
        upperFloor: null,
        rooftopArea: null,
        beds: 4,
        guestSuite: true,
        office: false,
        rooftop: false,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1zO67lAn86mtQJmt-mt-v-U68V6r_Xy0Z?usp=drive_link',
      },
    },
    {
      // Residence Five — Type IV (flagship)
      unitNumber: '5',
      unitType: 'Type IV',
      bedrooms: 6,
      bathrooms: 11,
      price: 3250000,
      launchPrice: 3250000,
      size: 548,
      status: UnitStatus.AVAILABLE,
      description:
        'Residence Five is Keanu\u2019s most expansive home, shaped for longer stays, larger gatherings, and the broadest outlook in the estate.',
      features: {
        land: 860,
        levels: '2 Storey + Rooftop',
        configuration: '6 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Five is structured around scale without excess: generous entertaining zones at lower level, private retreat above, and rooftop living as a final outdoor layer. A central lightwell brings daylight and volume into the heart of the home.',
        setting:
          'The residence combines broad internal scale with layered outlooks across ocean, rice field, and greenery, giving it the most expansive private setting in the estate.',
        distinctiveFeatures:
          '• Keanu\u2019s flagship residence\n• Broadest internal programme in the estate\n• Multigenerational living potential with rooftop ocean outlook',
        keyInclusions: buildKeyInclusions({
          rooftop: true,
          guestSuite: true,
          office: true,
        }),
        groundFloor: 310,
        terrace: 161,
        pool: 95,
        garden: 212,
        upperFloor: 190,
        rooftopArea: 48,
        beds: 7,
        guestSuite: true,
        office: true,
        rooftop: true,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1IBzU4CfvkqOyYLBdl36vq7NLBY7M7ebP?usp=drive_link',
      },
    },
    {
      // Residence Six — Type I
      unitNumber: '6',
      unitType: 'Type I',
      bedrooms: 3,
      bathrooms: 8,
      price: 2600000,
      launchPrice: 2600000,
      size: 448,
      status: UnitStatus.AVAILABLE,
      description:
        'At the estate\u2019s centre, Residence Six balances easier access with the layered privacy of the Type I plan.',
      features: {
        land: 770,
        levels: '2 Storey + Rooftop',
        configuration: '3 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Six combines the vertical zoning of Type I with a more connected estate position. Ground-level living opens toward the pool and planted garden, while the upper levels and rooftop terrace create a quieter sequence of retreat above.',
        setting:
          'Positioned closer to the centre of the estate, it benefits from immediate access to shared amenities while maintaining a landscaped residential outlook.',
        distinctiveFeatures:
          '• Central estate position\n• Immediate access to shared estate amenities\n• Rooftop terrace with ocean outlook above the estate',
        keyInclusions: buildKeyInclusions({
          rooftop: true,
          guestSuite: true,
          office: true,
        }),
        groundFloor: 208,
        terrace: 172,
        pool: 80,
        garden: 257,
        upperFloor: 190,
        rooftopArea: 50,
        beds: 4,
        guestSuite: true,
        office: true,
        rooftop: true,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1Q2zNWY9zCph3AKSoj1XA_YsnEjXPt8o5?usp=drive_link',
      },
    },
    {
      // Residence Seven — Type I
      unitNumber: '7',
      unitType: 'Type I',
      bedrooms: 3,
      bathrooms: 8,
      price: 2700000,
      launchPrice: 2700000,
      size: 448,
      status: UnitStatus.AVAILABLE,
      description:
        'On the front row, Residence Seven combines broader garden depth with a stronger outward outlook.',
      features: {
        land: 810,
        levels: '2 Storey + Rooftop',
        configuration: '3 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Seven follows the Type I sequence of garden-level living, upper-level retreat, and rooftop outlook. The layout supports clear separation between social and private use while maintaining a strong relationship to the landscape.',
        setting:
          'Its front-row setting brings wider ocean views from the upper level and rooftop, while the deeper land parcel gives the ground level a stronger sense of garden privacy.',
        distinctiveFeatures:
          '• Front-row position\n• Deeper planted garden setting\n• Stronger ocean outlook from upper level and rooftop',
        keyInclusions: buildKeyInclusions({
          rooftop: true,
          guestSuite: true,
          office: true,
        }),
        groundFloor: 208,
        terrace: 156,
        pool: 80,
        garden: 298,
        upperFloor: 190,
        rooftopArea: 50,
        beds: 4,
        guestSuite: true,
        office: true,
        rooftop: true,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1faJUPKj_yOf2opZ2uZnBLMG1bOeo58yS?usp=drive_link',
      },
    },
    {
      // Residence Eight — Type III (largest plot)
      unitNumber: '8',
      unitType: 'Type III',
      bedrooms: 3,
      bathrooms: 8,
      price: 2800000,
      launchPrice: 2800000,
      size: 321,
      status: UnitStatus.AVAILABLE,
      description:
        'Set on the estate\u2019s largest plot, Residence Eight gives single-storey living its broadest and most planted expression.',
      features: {
        land: 1060,
        levels: 'Single-storey',
        configuration: '3 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Eight uses its greater land area to extend the single-storey Type III idea: broad internal flow, uninterrupted movement, and a stronger relationship between home, garden, and pool. The internal gallery brings all major spaces into one continuous sequence.',
        setting:
          'The largest plot in the estate gives this residence the deepest planted setting and the strongest sense of separation from neighbouring homes.',
        distinctiveFeatures:
          '• Estate\u2019s largest plot\n• Deepest garden setting\n• Single-storey plan with broad internal flow',
        keyInclusions: buildKeyInclusions({
          rooftop: false,
          guestSuite: true,
          office: true,
        }),
        groundFloor: 321,
        terrace: 216,
        pool: 80,
        garden: 395,
        upperFloor: null,
        rooftopArea: null,
        beds: 4,
        guestSuite: true,
        office: true,
        rooftop: false,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1RVDoK-WkRFNR2xWS4wUMW709eND4aPYR?usp=drive_link',
      },
    },
    {
      // Residence Nine — Type II
      unitNumber: '9',
      unitType: 'Type II',
      bedrooms: 3,
      bathrooms: 7,
      price: 2450000,
      launchPrice: 2450000,
      size: 379,
      status: UnitStatus.AVAILABLE,
      description:
        'Residence Nine brings the Type II plan to the front row, with a broader outlook and greater openness.',
      features: {
        land: 440,
        levels: '2 Storey + Rooftop',
        configuration: '3 BR',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Nine expresses the Type II plan with a stronger connection to the coast. Social spaces remain grounded to the pool and garden, while upper levels and the rooftop terrace create elevation, privacy, and a more open sense of outlook.',
        setting:
          'Its front-row position opens wider views across the estate toward the coastline, particularly from the upper level and rooftop terrace.',
        distinctiveFeatures:
          '• Front-row placement\n• Stronger coastal outlook\n• Compact footprint with elevated rooftop living',
        keyInclusions: buildKeyInclusions({
          rooftop: true,
          guestSuite: false,
          office: true,
        }),
        groundFloor: 151,
        terrace: 111,
        pool: 60,
        garden: 123,
        upperFloor: 179,
        rooftopArea: 48,
        beds: 3,
        guestSuite: false,
        office: true,
        rooftop: true,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1Of9MzbvBS5IBgBdGz5X_7uNU5YG9Sg4t?usp=drive_link',
      },
    },
    {
      // Residence Ten — Type III
      unitNumber: '10',
      unitType: 'Type III',
      bedrooms: 3,
      bathrooms: 7,
      price: 2550000,
      launchPrice: 2550000,
      size: 293,
      status: UnitStatus.AVAILABLE,
      description:
        'Residence Ten balances single-storey beachfront living with a more sheltered, planted setting.',
      features: {
        land: 800,
        levels: 'Single-storey',
        configuration: '3 BR + Guest Suite',
        tenure: 'Leasehold (48 years)',
        leasehold: 48,
        livingConcept:
          'Residence Ten is shaped around uninterrupted single-level living, with direct continuity between interior spaces, pool terrace, and planted garden. An internal gallery supports ease of movement and strengthens the calm, horizontal rhythm of the plan.',
        setting:
          'Set on a spacious front-row plot, the residence balances ocean proximity with layered planting and a more protected internal outlook.',
        distinctiveFeatures:
          '• Single-level residential flow\n• Internal gallery\n• Balanced relationship between coastline and planted privacy',
        keyInclusions: buildKeyInclusions({
          rooftop: false,
          guestSuite: true,
          office: false,
        }),
        groundFloor: 293,
        terrace: 180,
        pool: 80,
        garden: 226,
        upperFloor: null,
        rooftopArea: null,
        beds: 4,
        guestSuite: true,
        office: false,
        rooftop: false,
        serviceArea: SERVICE_AREA,
        platformCreatives:
          'https://drive.google.com/drive/folders/1A9xwMQxJJv_CaEpFnEX_lkdaz-Fia1zi?usp=drive_link',
      },
    },
  ];

  // Image and floorplan maps
  const mediaByUnit: Record<
    string,
    { images: string[]; floorplans: string[]; onePager: string }
  > = {
    '1': {
      images: [
        '/images/residences/Residence 1/2614CC - Brio - PLOT 1 - VIEW 9 - REV 5- Photos.webp',
        '/images/residences/Residence 1/2614CC - Brio - PLOT 1 - VIEW 10 - REV 5- Photos.webp',
        '/images/residences/Residence 1/2614CC - Brio - PLOT 1 - VIEW 11 - REV 5- Photos.webp',
        '/images/residences/Residence 1/2614CC - Brio - PLOT 6 - VIEW 6 - REV 4- Photos.webp',
        '/images/residences/Residence 1/2614CC - Brio - PLOT 9 - VIEW 12 - REV 5- Photos.webp',
      ],
      floorplans: [
        '/images/residences/Residence 1/Floorplan 1.1.webp',
        '/images/residences/Residence 1/Floorplan 1.2.webp',
        '/images/residences/Residence 1/Floorplan 1.3.webp',
      ],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 01.pdf',
    },
    '2': {
      images: [
        '/images/residences/Residence 2/2614CC - Brio - PLOT 6 - VIEW 6 - REV 4- Photos.webp',
        '/images/residences/Residence 2/2614CC - Brio - PLOT 6 - VIEW 7 - REV 5- Photos.webp',
        '/images/residences/Residence 2/2614CC - Brio - PLOT 6 - VIEW 8 - REV 5- Photos.webp',
        '/images/residences/Residence 2/2614CC - Brio - PLOT 7 - VIEW 5 - REV 5- Photos.webp',
        '/images/residences/Residence 2/2614CC - Brio - PLOT 9 - VIEW 12 - REV 5- Photos.webp',
      ],
      floorplans: [
        '/images/residences/Residence 2/Floorplan 2.1.webp',
        '/images/residences/Residence 2/Floorplan 2.2.webp',
        '/images/residences/Residence 2/Floorplan 2.3.webp',
      ],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 02.pdf',
    },
    '3': {
      images: [
        '/images/residences/Residence 3/2614CC - Brio - PLOT 6 - VIEW 6 - REV 4- Photos.webp',
        '/images/residences/Residence 3/2614CC - Brio - PLOT 6 - VIEW 7 - REV 5- Photos.webp',
        '/images/residences/Residence 3/2614CC - Brio - PLOT 6 - VIEW 8 - REV 5- Photos.webp',
        '/images/residences/Residence 3/2614CC - Brio - PLOT 7 - VIEW 5 - REV 5- Photos.webp',
        '/images/residences/Residence 3/2614CC - Brio - PLOT 9 - VIEW 12 - REV 5- Photos.webp',
      ],
      floorplans: [
        '/images/residences/Residence 3/Floorplan 3.1.webp',
        '/images/residences/Residence 3/Floorplan 3.2.webp',
        '/images/residences/Residence 3/Floorplan 3.3.webp',
      ],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 03.pdf',
    },
    '4': {
      images: [
        '/images/residences/Residence 4/2614CC - Brio - PLOT 8 - VIEW 22 - FINAL.webp',
        '/images/residences/Residence 4/2614CC - Brio - PLOT 8 - VIEW 14B - REV 5- Photos.webp',
        '/images/residences/Residence 4/2614CC - Brio - PLOT 8 - VIEW 14C - REV 5- Photos.webp',
        '/images/residences/Residence 4/2614CC - Brio - PLOT 8 - VIEW 15 - REV 5- Photos.webp',
        '/images/residences/Residence 4/2614CC - Brio - PLOT 8 - VIEW 16 - REV 5- Photos.webp',
        '/images/residences/Residence 4/2614CC - Brio - PLOT 8 - VIEW 13 - REV 5- Photos.webp',
      ],
      floorplans: ['/images/residences/Residence 4/Floorplan 4.webp'],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 04.pdf',
    },
    '5': {
      images: [
        '/images/residences/Residence 5/2614CC - Brio - PLOT 5 - VIEW 17 - REV 5- Photos.webp',
        '/images/residences/Residence 5/2614CC - Brio - PLOT 5 - VIEW 18 - REV 5- Photos.webp',
        '/images/residences/Residence 5/2614CC - Brio - PLOT 5 - VIEW 19 - REV 4- Photos.webp',
        '/images/residences/Residence 5/2614CC - Brio - PLOT 6 - VIEW 6 - REV 4- Photos.webp',
      ],
      floorplans: [
        '/images/residences/Residence 5/Floorplan 5.1.webp',
        '/images/residences/Residence 5/Floorplan 5.2.webp',
        '/images/residences/Residence 5/Floorplan 5.3.webp',
      ],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 05.pdf',
    },
    '6': {
      images: [
        '/images/residences/Residence 6/2614CC - Brio - PLOT 6 - VIEW 6 - REV 4- Photos.webp',
        '/images/residences/Residence 6/2614CC - Brio - PLOT 6 - VIEW 7 - REV 5- Photos.webp',
        '/images/residences/Residence 6/2614CC - Brio - PLOT 6 - VIEW 8 - REV 5- Photos.webp',
        '/images/residences/Residence 6/2614CC - Brio - PLOT 7 - VIEW 5 - REV 5- Photos.webp',
        '/images/residences/Residence 6/2614CC - Brio - PLOT 9 - VIEW 12 - REV 5- Photos.webp',
      ],
      floorplans: [
        '/images/residences/Residence 6/Floorplan 6.1.webp',
        '/images/residences/Residence 6/Floorplan 6.2.webp',
        '/images/residences/Residence 6/Floorplan 6.3.webp',
      ],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 06.pdf',
    },
    '7': {
      images: [
        '/images/residences/Residence 7/2614CC - Brio - PLOT 6 - VIEW 6 - REV 4- Photos.webp',
        '/images/residences/Residence 7/2614CC - Brio - PLOT 6 - VIEW 7 - REV 5- Photos.webp',
        '/images/residences/Residence 7/2614CC - Brio - PLOT 6 - VIEW 8 - REV 5- Photos.webp',
        '/images/residences/Residence 7/2614CC - Brio - PLOT 7 - VIEW 5 - REV 5- Photos.webp',
        '/images/residences/Residence 7/2614CC - Brio - PLOT 9 - VIEW 12 - REV 5- Photos.webp',
      ],
      floorplans: [
        '/images/residences/Residence 7/Floorplan 7.1.webp',
        '/images/residences/Residence 7/Floorplan 7.2.webp',
        '/images/residences/Residence 7/Floorplan 7.3.webp',
      ],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 07.pdf',
    },
    '8': {
      images: [
        '/images/residences/Residence 8/2614CC - Brio - PLOT 8 - VIEW 22 - FINAL.webp',
        '/images/residences/Residence 8/2614CC - Brio - PLOT 8 - VIEW 14B - REV 5- Photos.webp',
        '/images/residences/Residence 8/2614CC - Brio - PLOT 8 - VIEW 14C - REV 5- Photos.webp',
        '/images/residences/Residence 8/2614CC - Brio - PLOT 8 - VIEW 15 - REV 5- Photos.webp',
        '/images/residences/Residence 8/2614CC - Brio - PLOT 8 - VIEW 16 - REV 5- Photos.webp',
        '/images/residences/Residence 8/2614CC - Brio - PLOT 8 - VIEW 13 - REV 5- Photos.webp',
      ],
      floorplans: ['/images/residences/Residence 8/Floorplan 8.webp'],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 08.pdf',
    },
    '9': {
      images: [
        '/images/residences/Residence 9/2614CC - Brio - PLOT 9 - VIEW 12 - REV 5- Photos.webp',
        '/images/residences/Residence 9/2614CC - Brio - PLOT 1 - VIEW 10 - REV 5- Photos.webp',
        '/images/residences/Residence 9/2614CC - Brio - PLOT 1 - VIEW 11 - REV 5- Photos.webp',
        '/images/residences/Residence 9/2614CC - Brio - PLOT 1 - VIEW 9 - REV 5- Photos.webp',
        '/images/residences/Residence 9/2614CC - Brio - PLOT 6 - VIEW 6 - REV 4- Photos.webp',
      ],
      floorplans: [
        '/images/residences/Residence 9/Floorplan 9.1.webp',
        '/images/residences/Residence 9/Floorplan 9.2.webp',
        '/images/residences/Residence 9/Floorplan 9.3.webp',
      ],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 09.pdf',
    },
    '10': {
      images: [
        '/images/residences/Residence 10/2614CC - Brio - PLOT 8 - VIEW 22 - FINAL.webp',
        '/images/residences/Residence 10/2614CC - Brio - PLOT 8 - VIEW 14B - REV 5- Photos.webp',
        '/images/residences/Residence 10/2614CC - Brio - PLOT 8 - VIEW 14C - REV 5- Photos.webp',
        '/images/residences/Residence 10/2614CC - Brio - PLOT 8 - VIEW 15 - REV 5- Photos.webp',
        '/images/residences/Residence 10/2614CC - Brio - PLOT 8 - VIEW 16 - REV 5- Photos.webp',
        '/images/residences/Residence 10/2614CC - Brio - PLOT 8 - VIEW 13 - REV 5- Photos.webp',
      ],
      floorplans: ['/images/residences/Residence 10/Floorplan 10.webp'],
      onePager: '/images/Floorplans One Pagers/RESIDENCE 10.pdf',
    },
  };

  // Create units
  for (const data of unitData) {
    const residenceNum = data.unitNumber.replace(/[^\d]/g, '');
    const media = mediaByUnit[residenceNum] || { images: [], floorplans: [], onePager: null };

    // Add floorplans to features JSON
    const featuresWithFloorplans = {
      ...data.features,
      floorplans: media.floorplans,
      onePagerUrl: media.onePager,
    };

    const unit = await prisma.unit.create({
      data: {
        id: randomUUID(),
        projectId: project.id,
        unitNumber: data.unitNumber,
        unitType: data.unitType,
        floor: null,
        size: data.size,
        bedrooms: data.bedrooms,
        bathrooms: data.bathrooms,
        price: data.price,
        launchPrice: data.launchPrice,
        shortlistCount: 0,
        status: data.status,
        description: data.description,
        floorPlanUrl: media.floorplans[0] || `/images/floor-plan.svg`, // Keep first as fallback
        imageUrls: media.images.length > 0 ? media.images : [],
        features: featuresWithFloorplans,
        xPosition: null,
        yPosition: null,
      },
    });

    units.push(unit);
  }

  console.log(`  ✅ Created ${units.length} units for ${project.name}`);
  return units;
}
