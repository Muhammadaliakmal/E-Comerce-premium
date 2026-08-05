/**
 * Shared Mongoose schema conventions.
 *
 * Article VIII.6: "Every document carries `createdAt`, `updatedAt`, and a
 * `schemaVersion`." This plugin applies those uniformly so no model re-specifies
 * them. Domain schemas call `applyBaseSchema(schema, { schemaVersion })`.
 *
 * Soft-delete (Article VIII.5) and optimistic concurrency (Article VIII.7) are
 * opt-in via options, since they apply to commerce records specifically rather than
 * every collection.
 */
import type { Schema } from 'mongoose';

export interface BaseSchemaOptions {
  /** The document's schema version. Migrations bump this (Article VIII.6). */
  schemaVersion: number;
  /** Add a soft-delete `deletedAt` field and default queries that exclude it. */
  softDelete?: boolean;
  /** Enable Mongoose optimistic concurrency for contended writes. */
  optimisticConcurrency?: boolean;
}

/**
 * Apply the base conventions to a schema in place. Returns the same schema for
 * chaining.
 */
export function applyBaseSchema<S extends Schema>(schema: S, options: BaseSchemaOptions): S {
  const { schemaVersion, softDelete = false, optimisticConcurrency = false } = options;

  // createdAt / updatedAt, maintained by Mongoose.
  schema.set('timestamps', true);

  // Immutable-after-create version stamp, defaulted so callers never set it.
  schema.add({
    schemaVersion: { type: Number, required: true, default: schemaVersion, immutable: true },
  });

  if (optimisticConcurrency) {
    schema.set('optimisticConcurrency', true);
  }

  if (softDelete) {
    schema.add({ deletedAt: { type: Date, default: null, index: true } });
    // Exclude soft-deleted documents from ordinary finds unless explicitly asked.
    const excludeDeleted = function (this: { getFilter(): Record<string, unknown> }): void {
      const filter = this.getFilter();
      if (!('deletedAt' in filter) && !('includeDeleted' in filter)) {
        filter.deletedAt = null;
      }
      if ('includeDeleted' in filter) delete filter.includeDeleted;
    };
    schema.pre('find', excludeDeleted);
    schema.pre('findOne', excludeDeleted);
    schema.pre('countDocuments', excludeDeleted);
  }

  return schema;
}
