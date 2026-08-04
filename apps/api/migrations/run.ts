/**
 * Migration CLI entry point.
 *
 * Usage (from the api workspace): `pnpm migrate`. Connects to Mongo, applies pending
 * migrations, and exits non-zero on failure so CI and deploy pipelines can gate on it.
 */
import mongoose from 'mongoose';
import { connectMongo, disconnectMongo } from '../src/lib/mongoose.js';
import { logger } from '../src/lib/logger.js';
import { runMigrations } from './runner.js';
import { migrations } from './index.js';

async function main(): Promise<void> {
  await connectMongo();
  const db = mongoose.connection.db;
  if (!db) throw new Error('no database handle after connect');

  const ran = await runMigrations(db, migrations, logger);
  if (ran.length === 0) {
    logger.info('migrations up to date; nothing to apply');
  } else {
    logger.info({ applied: ran }, `applied ${ran.length} migration(s)`);
  }
  await disconnectMongo();
}

main().catch((err) => {
  logger.error({ err }, 'migration run failed');
  process.exitCode = 1;
  void disconnectMongo();
});
