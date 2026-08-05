/**
 * Object storage abstraction.
 *
 * The image pipeline depends on this narrow interface, not on the AWS SDK directly, so
 * it can be driven by an in-memory double in tests and by S3/MinIO/R2 in production.
 * Only the three operations the pipeline needs are exposed.
 */
import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import type { S3Config } from '../config/env.js';

export interface ObjectStore {
  /** Fetch an object's bytes by key. */
  get(key: string): Promise<Buffer>;
  /** Store bytes at a key with a content type. Overwrites. */
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** The public URL an object is served from (CDN or bucket endpoint). */
  publicUrl(key: string): string;
}

/** Collect a Node/AWS readable stream into a single Buffer. */
async function streamToBuffer(stream: AsyncIterable<Uint8Array>): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

/** An S3-backed object store. Works with AWS S3 and S3-compatible endpoints. */
export function createS3ObjectStore(config: S3Config): ObjectStore {
  const client = new S3Client({
    region: config.region,
    forcePathStyle: config.forcePathStyle,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
    ...(config.endpoint ? { endpoint: config.endpoint } : {}),
  });
  const base = config.publicUrl.replace(/\/+$/, '');

  return {
    async get(key: string): Promise<Buffer> {
      const out = await client.send(new GetObjectCommand({ Bucket: config.bucket, Key: key }));
      if (!out.Body) throw new Error(`object store: empty body for "${key}"`);
      return streamToBuffer(out.Body as AsyncIterable<Uint8Array>);
    },
    async put(key: string, body: Buffer, contentType: string): Promise<void> {
      await client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
        }),
      );
    },
    publicUrl(key: string): string {
      return `${base}/${key.replace(/^\/+/, '')}`;
    },
  };
}
