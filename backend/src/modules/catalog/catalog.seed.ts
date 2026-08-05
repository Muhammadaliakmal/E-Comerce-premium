/**
 * Catalog seed — real, versioned, idempotent (Article I: "Seed scripts are real,
 * versioned, and idempotent"; Stage 8 deliverable).
 *
 * Every record is upserted on its natural key (category slug, media storageKey,
 * product slug, variant sku), so running the seed any number of times converges to the
 * same catalogue and never duplicates. The media rows carry only the JPEG baseline and
 * a storageKey; the AVIF/WebP derivatives are produced later by the image job, which is
 * why `avif`/`webp` start null (Article VI: JPEG is the guaranteed fallback).
 *
 * The copy here is illustrative seed content for a store of well-made everyday objects;
 * replace it with the real catalogue when merchandising is finalised.
 */
import type { Types } from 'mongoose';
import { CURRENCY } from '@cartflow/config';
import { Category, Media, Product, Variant } from './catalog.model.js';

/** Resolve a natural key to its id, failing loudly if a prior upsert did not land. */
function requireId(map: Map<string, Types.ObjectId>, key: string): Types.ObjectId {
  const id = map.get(key);
  if (!id) throw new Error(`seed: expected an id for "${key}" but none was found`);
  return id;
}

interface SeedCategory {
  slug: string;
  name: string;
  description: string;
  position: number;
}

interface SeedProduct {
  slug: string;
  name: string;
  kicker: string;
  description: string;
  categorySlug: string;
  priceMinor: number;
  wasPriceMinor: number | null;
  badge: string | null;
  finishes: string[];
  available: boolean;
  specs: Array<{ label: string; value: string }>;
  media: { storageKey: string; alt: string };
  variants: Array<{ sku: string; finish: string; size: string | null; priceMinor: number }>;
}

const CATEGORIES: SeedCategory[] = [
  {
    slug: 'seating',
    name: 'Seating',
    description: 'Chairs and stools built to last.',
    position: 0,
  },
  { slug: 'lighting', name: 'Lighting', description: 'Warm, considered light.', position: 1 },
  {
    slug: 'storage',
    name: 'Storage',
    description: 'Shelving and cases with quiet lines.',
    position: 2,
  },
  { slug: 'tabletop', name: 'Tabletop', description: 'Objects for the daily table.', position: 3 },
];

const MEDIA_BASE = 'https://images.cartflow.example';

const PRODUCTS: SeedProduct[] = [
  {
    slug: 'oak-dining-chair',
    name: 'Oak Dining Chair',
    kicker: 'Solid oak',
    description:
      'A stackable dining chair in solid oak, joined without visible hardware. The seat is shaped for long dinners; the frame is finished with a hard-wax oil that ages well.',
    categorySlug: 'seating',
    priceMinor: 18_900,
    wasPriceMinor: 22_900,
    badge: 'New',
    finishes: ['Oak', 'Walnut'],
    available: true,
    specs: [
      { label: 'Material', value: 'Solid oak' },
      { label: 'Dimensions', value: '46 × 52 × 82 cm' },
      { label: 'Weight', value: '5.4 kg' },
    ],
    media: { storageKey: 'seed/oak-dining-chair', alt: 'An oak dining chair against a plain wall' },
    variants: [
      { sku: 'CHR-OAK-OAK', finish: 'Oak', size: null, priceMinor: 18_900 },
      { sku: 'CHR-OAK-WAL', finish: 'Walnut', size: null, priceMinor: 19_900 },
    ],
  },
  {
    slug: 'ash-counter-stool',
    name: 'Ash Counter Stool',
    kicker: 'Steam-bent ash',
    description:
      'A counter-height stool with a steam-bent ash backrest and a footrest sized for daily use. Light enough to move with one hand.',
    categorySlug: 'seating',
    priceMinor: 12_900,
    wasPriceMinor: null,
    badge: null,
    finishes: ['Ash', 'Black'],
    available: true,
    specs: [
      { label: 'Material', value: 'Steam-bent ash' },
      { label: 'Seat height', value: '65 cm' },
    ],
    media: { storageKey: 'seed/ash-counter-stool', alt: 'A pale ash counter stool' },
    variants: [
      { sku: 'STL-ASH-ASH', finish: 'Ash', size: '65cm', priceMinor: 12_900 },
      { sku: 'STL-ASH-BLK', finish: 'Black', size: '65cm', priceMinor: 12_900 },
    ],
  },
  {
    slug: 'brass-table-lamp',
    name: 'Brass Table Lamp',
    kicker: 'Weighted base',
    description:
      'A table lamp with a spun-brass shade and a weighted base that stays put. Dimmable in three steps from a touch of the stem.',
    categorySlug: 'lighting',
    priceMinor: 24_900,
    wasPriceMinor: null,
    badge: 'Featured',
    finishes: ['Brass', 'Nickel'],
    available: true,
    specs: [
      { label: 'Finish', value: 'Spun brass' },
      { label: 'Bulb', value: 'E27, max 8W LED' },
      { label: 'Cable', value: '2 m, braided' },
    ],
    media: { storageKey: 'seed/brass-table-lamp', alt: 'A brass table lamp lit softly' },
    variants: [
      { sku: 'LMP-BRS-BRS', finish: 'Brass', size: null, priceMinor: 24_900 },
      { sku: 'LMP-BRS-NKL', finish: 'Nickel', size: null, priceMinor: 24_900 },
    ],
  },
  {
    slug: 'steel-wall-sconce',
    name: 'Steel Wall Sconce',
    kicker: 'Powder-coated',
    description:
      'A minimal wall sconce in powder-coated steel that throws light up and down. Hard-wired or plug-in with the same bracket.',
    categorySlug: 'lighting',
    priceMinor: 8_900,
    wasPriceMinor: 10_900,
    badge: null,
    finishes: ['Steel', 'Black'],
    available: false,
    specs: [
      { label: 'Finish', value: 'Powder-coated steel' },
      { label: 'Projection', value: '11 cm' },
    ],
    media: { storageKey: 'seed/steel-wall-sconce', alt: 'A steel wall sconce on a plain wall' },
    variants: [
      { sku: 'SCN-STL-STL', finish: 'Steel', size: null, priceMinor: 8_900 },
      { sku: 'SCN-STL-BLK', finish: 'Black', size: null, priceMinor: 8_900 },
    ],
  },
  {
    slug: 'walnut-sideboard',
    name: 'Walnut Sideboard',
    kicker: 'Soft-close doors',
    description:
      'A sideboard in solid walnut with soft-close doors and an adjustable shelf. Cable ports at the back for a media setup.',
    categorySlug: 'storage',
    priceMinor: 89_900,
    wasPriceMinor: null,
    badge: null,
    finishes: ['Walnut', 'Oak'],
    available: true,
    specs: [
      { label: 'Material', value: 'Solid walnut' },
      { label: 'Dimensions', value: '160 × 45 × 72 cm' },
    ],
    media: { storageKey: 'seed/walnut-sideboard', alt: 'A walnut sideboard with two doors' },
    variants: [
      { sku: 'SBD-WAL-WAL', finish: 'Walnut', size: '160cm', priceMinor: 89_900 },
      { sku: 'SBD-WAL-OAK', finish: 'Oak', size: '160cm', priceMinor: 84_900 },
    ],
  },
  {
    slug: 'powder-coated-shelf',
    name: 'Powder-Coated Shelf',
    kicker: 'Wall-mounted',
    description:
      'A single wall shelf in powder-coated steel with a lip that keeps books upright. Hardware included for solid and hollow walls.',
    categorySlug: 'storage',
    priceMinor: 15_900,
    wasPriceMinor: null,
    badge: null,
    finishes: ['White', 'Black'],
    available: true,
    specs: [
      { label: 'Finish', value: 'Powder-coated steel' },
      { label: 'Length', value: '80 cm' },
    ],
    media: { storageKey: 'seed/powder-coated-shelf', alt: 'A white wall shelf' },
    variants: [
      { sku: 'SHF-PC-WHT', finish: 'White', size: '80cm', priceMinor: 15_900 },
      { sku: 'SHF-PC-BLK', finish: 'Black', size: '80cm', priceMinor: 15_900 },
    ],
  },
  {
    slug: 'stoneware-mug-set',
    name: 'Stoneware Mug Set',
    kicker: 'Set of four',
    description:
      'Four stoneware mugs, glazed by hand so no two match exactly. Dishwasher and microwave safe.',
    categorySlug: 'tabletop',
    priceMinor: 4_900,
    wasPriceMinor: 6_400,
    badge: 'New',
    finishes: ['Clay', 'Slate'],
    available: true,
    specs: [
      { label: 'Material', value: 'Glazed stoneware' },
      { label: 'Volume', value: '300 ml each' },
    ],
    media: { storageKey: 'seed/stoneware-mug-set', alt: 'Four stoneware mugs' },
    variants: [
      { sku: 'MUG-SW-CLY', finish: 'Clay', size: 'Set of 4', priceMinor: 4_900 },
      { sku: 'MUG-SW-SLT', finish: 'Slate', size: 'Set of 4', priceMinor: 4_900 },
    ],
  },
  {
    slug: 'linen-table-runner',
    name: 'Linen Table Runner',
    kicker: 'Stonewashed',
    description:
      'A stonewashed linen table runner with mitred corners, soft from the first wash. Colour-fast and pre-shrunk.',
    categorySlug: 'tabletop',
    priceMinor: 3_900,
    wasPriceMinor: null,
    badge: null,
    finishes: ['Flax', 'Charcoal'],
    available: true,
    specs: [
      { label: 'Material', value: '100% linen' },
      { label: 'Dimensions', value: '45 × 200 cm' },
    ],
    media: { storageKey: 'seed/linen-table-runner', alt: 'A flax linen table runner' },
    variants: [
      { sku: 'RUN-LN-FLX', finish: 'Flax', size: '200cm', priceMinor: 3_900 },
      { sku: 'RUN-LN-CHR', finish: 'Charcoal', size: '200cm', priceMinor: 3_900 },
    ],
  },
];

export interface SeedResult {
  categories: number;
  media: number;
  products: number;
  variants: number;
}

/**
 * Upsert the whole catalogue on natural keys. Idempotent: a second run matches every
 * existing record and updates it in place, changing no counts.
 */
export async function seedCatalog(): Promise<SeedResult> {
  // 1. Categories, keyed by slug.
  await Category.bulkWrite(
    CATEGORIES.map((c) => ({
      updateOne: {
        filter: { slug: c.slug },
        update: { $set: { name: c.name, description: c.description, position: c.position } },
        upsert: true,
      },
    })),
  );
  const categoryIdBySlug = new Map(
    (await Category.find({ slug: { $in: CATEGORIES.map((c) => c.slug) } }).lean()).map((c) => [
      c.slug,
      c._id,
    ]),
  );

  // 2. Media, keyed by storageKey. Only the JPEG baseline is known pre-derivatives.
  await Media.bulkWrite(
    PRODUCTS.map((p) => ({
      updateOne: {
        filter: { storageKey: p.media.storageKey },
        update: {
          $set: {
            alt: p.media.alt,
            width: 1600,
            height: 2000,
            sources: { avif: null, webp: null, jpeg: `${MEDIA_BASE}/${p.media.storageKey}.jpg` },
          },
        },
        upsert: true,
      },
    })),
  );
  const mediaIdByKey = new Map(
    (await Media.find({ storageKey: { $in: PRODUCTS.map((p) => p.media.storageKey) } }).lean())
      .filter((m): m is typeof m & { storageKey: string } => m.storageKey !== null)
      .map((m) => [m.storageKey, m._id]),
  );

  // 3. Products, keyed by slug, linked to their category and lead image.
  await Product.bulkWrite(
    PRODUCTS.map((p) => ({
      updateOne: {
        filter: { slug: p.slug },
        update: {
          $set: {
            name: p.name,
            kicker: p.kicker,
            description: p.description,
            categoryId: requireId(categoryIdBySlug, p.categorySlug),
            priceMinor: p.priceMinor,
            wasPriceMinor: p.wasPriceMinor,
            currency: CURRENCY,
            badge: p.badge,
            finishes: p.finishes,
            available: p.available,
            media: [requireId(mediaIdByKey, p.media.storageKey)],
            specs: p.specs,
            status: 'active',
          },
        },
        upsert: true,
      },
    })),
  );
  const productIdBySlug = new Map(
    (await Product.find({ slug: { $in: PRODUCTS.map((p) => p.slug) } }).lean()).map((p) => [
      p.slug,
      p._id,
    ]),
  );

  // 4. Variants, keyed by sku.
  const variantOps = PRODUCTS.flatMap((p) =>
    p.variants.map((v) => ({
      updateOne: {
        filter: { sku: v.sku },
        update: {
          $set: {
            productId: requireId(productIdBySlug, p.slug),
            finish: v.finish,
            size: v.size,
            priceMinor: v.priceMinor,
            wasPriceMinor: p.wasPriceMinor,
            available: p.available,
          },
        },
        upsert: true,
      },
    })),
  );
  await Variant.bulkWrite(variantOps);

  return {
    categories: CATEGORIES.length,
    media: PRODUCTS.length,
    products: PRODUCTS.length,
    variants: variantOps.length,
  };
}
