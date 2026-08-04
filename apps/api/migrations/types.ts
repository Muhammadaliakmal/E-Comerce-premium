/**
 * Migration contract.
 *
 * Article VIII.6: "Migrations are versioned files in `apps/api/migrations`, never
 * ad-hoc shell commands." Each migration is a small module with a `version`, an
 * `up`, and an optional `down`, registered in order in `index.ts`.
 */
import type { mongo } from 'mongoose';

/** The native MongoDB driver `Db`, taken from Mongoose's bundled driver to avoid version drift. */
export type Db = mongo.Db;

export interface Migration {
  /** Sortable, unique id, e.g. `0001-init`. Determines run order. */
  version: string;
  /** Apply the change forward. */
  up(db: Db): Promise<void>;
  /** Reverse it, where reversible. */
  down?(db: Db): Promise<void>;
}
