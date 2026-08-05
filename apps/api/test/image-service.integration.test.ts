/**
 * Image derivative pipeline (Stage 8). Drives the real sharp transform against an
 * in-memory object store so the whole path is exercised without S3: read original →
 * produce AVIF/WebP/JPEG → store → record sources and true dimensions on the media doc.
 */
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import sharp from 'sharp';
import { createTestContext, type TestContext } from './helpers/harness.js';
import { Media } from '../src/modules/catalog/catalog.model.js';
import { deriveMediaDerivatives } from '../src/modules/catalog/image.service.js';
import type { ObjectStore } from '../src/lib/object-store.js';

let ctx: TestContext;

/** An in-memory object store standing in for S3. */
class MemoryStore implements ObjectStore {
  readonly objects = new Map<string, { body: Buffer; contentType: string }>();
  constructor(private readonly base = 'https://cdn.test') {}
  get(key: string): Promise<Buffer> {
    const hit = this.objects.get(key);
    if (!hit) return Promise.reject(new Error(`missing ${key}`));
    return Promise.resolve(hit.body);
  }
  put(key: string, body: Buffer, contentType: string): Promise<void> {
    this.objects.set(key, { body, contentType });
    return Promise.resolve();
  }
  publicUrl(key: string): string {
    return `${this.base}/${key}`;
  }
}

/** A real 1600×2000 JPEG, the shape a product original would have. */
async function originalJpeg(): Promise<Buffer> {
  return sharp({
    create: { width: 1600, height: 2000, channels: 3, background: { r: 130, g: 130, b: 130 } },
  })
    .jpeg()
    .toBuffer();
}

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.teardown();
});

beforeEach(async () => {
  await Media.deleteMany({});
});

describe('deriveMediaDerivatives', () => {
  it('produces AVIF/WebP/JPEG, stores them, and records sources + dimensions', async () => {
    const store = new MemoryStore();
    store.objects.set('seed/oak-dining-chair', {
      body: await originalJpeg(),
      contentType: 'image/jpeg',
    });

    const media = await Media.create({
      alt: 'An oak dining chair',
      width: 1, // deliberately wrong; the pipeline must correct from the real image
      height: 1,
      sources: { avif: null, webp: null, jpeg: 'https://cdn.test/seed/oak-dining-chair.jpg' },
      storageKey: 'seed/oak-dining-chair',
    });

    const sources = await deriveMediaDerivatives(media._id.toString(), { store });

    // Three derivatives were written to storage with the right content types.
    expect(store.objects.has('seed/oak-dining-chair.avif')).toBe(true);
    expect(store.objects.has('seed/oak-dining-chair.webp')).toBe(true);
    expect(store.objects.has('seed/oak-dining-chair.jpg')).toBe(true);
    expect(store.objects.get('seed/oak-dining-chair.avif')!.contentType).toBe('image/avif');
    expect(store.objects.get('seed/oak-dining-chair.avif')!.body.length).toBeGreaterThan(0);

    // Each stored object is a valid image of that format.
    const avifMeta = await sharp(store.objects.get('seed/oak-dining-chair.avif')!.body).metadata();
    expect(avifMeta.format).toBe('heif'); // sharp reports AVIF as heif
    const webpMeta = await sharp(store.objects.get('seed/oak-dining-chair.webp')!.body).metadata();
    expect(webpMeta.format).toBe('webp');

    // The returned sources are the public URLs.
    expect(sources).toEqual({
      avif: 'https://cdn.test/seed/oak-dining-chair.avif',
      webp: 'https://cdn.test/seed/oak-dining-chair.webp',
      jpeg: 'https://cdn.test/seed/oak-dining-chair.jpg',
    });

    // The media document now carries the sources and the corrected dimensions.
    const updated = await Media.findById(media._id).lean();
    expect(updated!.sources).toEqual(sources);
    expect(updated!.width).toBe(1600);
    expect(updated!.height).toBe(2000);
  });

  it('404s when the media does not exist', async () => {
    const store = new MemoryStore();
    await expect(
      deriveMediaDerivatives('64b7f0e11f000000000000aa', { store }),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it('rejects media with no source key', async () => {
    const store = new MemoryStore();
    const media = await Media.create({
      alt: 'no source',
      width: 10,
      height: 10,
      sources: { avif: null, webp: null, jpeg: 'https://cdn.test/x.jpg' },
      storageKey: null,
    });
    await expect(deriveMediaDerivatives(media._id.toString(), { store })).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
    });
  });
});
