/**
 * Migration runner.
 *
 * Applies pending migrations in version order and records each in a `_migrations`
 * collection so it never runs twice. Idempotent: running with nothing pending is a
 * no-op. Pure with respect to its inputs (db + list), so it is unit-testable against
 * `mongodb-memory-server`.
 */
import type { Db, Migration } from './types.js';

const LEDGER = '_migrations';

export interface MigrationLog {
  info(obj: object, msg: string): void;
}

/**
 * Run every migration in `migrations` that has not yet been applied to `db`, in
 * ascending `version` order. Returns the versions actually applied this run.
 */
export async function runMigrations(
  db: Db,
  migrations: Migration[],
  log?: MigrationLog,
): Promise<string[]> {
  const ledger = db.collection<{ version: string; appliedAt: Date }>(LEDGER);
  await ledger.createIndex({ version: 1 }, { unique: true });

  const applied = new Set((await ledger.find().toArray()).map((doc) => doc.version));
  const ordered = [...migrations].sort((a, b) => a.version.localeCompare(b.version));

  const ran: string[] = [];
  for (const migration of ordered) {
    if (applied.has(migration.version)) continue;
    await migration.up(db);
    await ledger.insertOne({ version: migration.version, appliedAt: new Date() });
    ran.push(migration.version);
    log?.info({ version: migration.version }, 'migration applied');
  }
  return ran;
}
