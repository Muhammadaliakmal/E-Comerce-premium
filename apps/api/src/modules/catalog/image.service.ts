/**
 * Image derivative service (Stage 8: "Image pipeline: sharp → AVIF/WebP/JPEG
 * derivatives to S3, on a BullMQ job").
 *
 * Given a media id, it reads the original from the object store, produces AVIF, WebP,
 * and JPEG derivatives with sharp, writes them back, and records their public URLs and
 * true pixel dimensions on the media document. JPEG is always produced as the
 * guaranteed baseline (Article VI). Pure with respect to its injected `ObjectStore`, so
 * it is driven by an in-memory double in tests and by S3 in the worker.
 */
import sharp from 'sharp';
import { AppError } from '../../lib/app-error.js';
import type { ObjectStore } from '../../lib/object-store.js';
import * as repo from './catalog.repository.js';

/** Encoder qualities — tuned for photographic product imagery, monochrome after CSS. */
const QUALITY = { avif: 50, webp: 72, jpeg: 80 } as const;

export interface ImageServiceDeps {
  store: ObjectStore;
}

export interface DerivedSources {
  avif: string;
  webp: string;
  jpeg: string;
}

/** Strip a trailing file extension from a storage key so derivatives share a stem. */
function stem(key: string): string {
  return key.replace(/\.[^./]+$/, '');
}

/**
 * Derive and persist the responsive sources for one media row. Idempotent: re-running
 * overwrites the same derivative keys and rewrites the same document fields.
 */
export async function deriveMediaDerivatives(
  mediaId: string,
  deps: ImageServiceDeps,
): Promise<DerivedSources> {
  const media = await repo.findMediaById(mediaId);
  if (!media) throw AppError.notFound('That image could not be found.');
  if (!media.storageKey) {
    throw AppError.validation('This image has no source to derive from.');
  }

  const original = await deps.store.get(media.storageKey);
  const metadata = await sharp(original).metadata();

  const base = stem(media.storageKey);
  const keys = { avif: `${base}.avif`, webp: `${base}.webp`, jpeg: `${base}.jpg` };

  const [avif, webp, jpeg] = await Promise.all([
    sharp(original).avif({ quality: QUALITY.avif }).toBuffer(),
    sharp(original).webp({ quality: QUALITY.webp }).toBuffer(),
    sharp(original).jpeg({ quality: QUALITY.jpeg, mozjpeg: true }).toBuffer(),
  ]);

  await Promise.all([
    deps.store.put(keys.avif, avif, 'image/avif'),
    deps.store.put(keys.webp, webp, 'image/webp'),
    deps.store.put(keys.jpeg, jpeg, 'image/jpeg'),
  ]);

  const sources: DerivedSources = {
    avif: deps.store.publicUrl(keys.avif),
    webp: deps.store.publicUrl(keys.webp),
    jpeg: deps.store.publicUrl(keys.jpeg),
  };

  await repo.updateMediaDerivatives(mediaId, sources, {
    width: metadata.width ?? media.width,
    height: metadata.height ?? media.height,
  });

  return sources;
}
