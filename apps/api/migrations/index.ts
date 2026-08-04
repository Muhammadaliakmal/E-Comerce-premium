/**
 * The ordered migration registry.
 *
 * Append new migrations here, in version order. Kept explicit (rather than globbed
 * from disk) so the set that will run is identical under ts-node, Vitest, and the
 * compiled build. Stage 6 ships no schema, so the list is empty; Stage 8 onward adds
 * index and backfill migrations.
 */
import type { Migration } from './types.js';

export const migrations: Migration[] = [];
