/**
 * Initial stock seed. Idempotent: one RECEIPT movement per variant, guarded by a stable seed
 * reason so re-running never inflates stock, plus the per-variant lock document. Runs after the
 * catalog seed so every seeded product is actually buyable.
 */
import { Variant } from '../catalog/catalog.model.js';
import { StockLevel, StockMovement } from './stock.model.js';

const INITIAL_STOCK = 25;
const SEED_REASON = 'seed:initial';

export async function seedInitialStock(): Promise<{ variants: number; received: number }> {
  const variants = await Variant.find({}).select('_id').exec();
  let received = 0;
  for (const variant of variants) {
    await StockLevel.updateOne(
      { variantId: variant._id },
      { $setOnInsert: { version: 0 } },
      { upsert: true },
    );
    const already = await StockMovement.exists({
      variantId: variant._id,
      type: 'RECEIPT',
      reason: SEED_REASON,
    });
    if (!already) {
      await StockMovement.create({
        variantId: variant._id,
        type: 'RECEIPT',
        quantity: INITIAL_STOCK,
        reason: SEED_REASON,
        actor: 'system:seed',
      });
      received += 1;
    }
  }
  return { variants: variants.length, received };
}
