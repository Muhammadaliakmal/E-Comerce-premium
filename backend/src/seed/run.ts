/**
 * Seed CLI entry point.
 *
 * Usage (from the api workspace): `pnpm seed`. Connects to Mongo, upserts the
 * catalogue, and exits non-zero on failure. Idempotent — safe to run repeatedly and in
 * deploy pipelines.
 */
import { connectMongo, disconnectMongo } from '../lib/mongoose.js';
import { logger } from '../lib/logger.js';
import { seedCatalog } from '../modules/catalog/catalog.seed.js';
import { seedInitialStock } from '../modules/cart/stock.seed.js';

async function main(): Promise<void> {
  await connectMongo();
  const catalog = await seedCatalog();
  logger.info(catalog, 'catalog seed complete');
  const stock = await seedInitialStock();
  logger.info(stock, 'stock seed complete');
  await disconnectMongo();
}

main().catch((err) => {
  logger.error({ err }, 'catalog seed failed');
  process.exitCode = 1;
  void disconnectMongo();
});
