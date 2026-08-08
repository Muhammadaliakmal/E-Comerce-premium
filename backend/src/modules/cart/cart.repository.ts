/**
 * Cart & stock data access. Every function that participates in a reservation takes the Mongo
 * `session` so the service can run reserve → ledger append → cart write as one transaction
 * (Article VII: multi-document writes use transactions). The service never touches Mongoose
 * directly; it goes through here.
 */
import { Types, type ClientSession, type HydratedDocument } from 'mongoose';
import {
  Media,
  Product,
  Variant,
  type MediaDoc,
  type ProductDoc,
  type VariantDoc,
} from '../catalog/catalog.model.js';
import { Cart, type CartDoc } from './cart.model.js';
import { StockLevel, StockMovement, type StockMovementType } from './stock.model.js';

export type CartDocument = HydratedDocument<CartDoc>;

export function findCartByKey(key: string, session?: ClientSession): Promise<CartDocument | null> {
  const query = Cart.findOne({ key });
  if (session) query.session(session);
  return query.exec();
}

export async function createCart(
  key: string,
  expiresAt: Date,
  session: ClientSession,
): Promise<CartDocument> {
  const [cart] = await Cart.create([{ key, lines: [], expiresAt }], { session });
  return cart as CartDocument;
}

export async function saveCart(cart: CartDocument, session: ClientSession): Promise<void> {
  await cart.save({ session });
}

export function findVariant(
  variantId: string,
  session: ClientSession,
): Promise<HydratedDocument<VariantDoc> | null> {
  return Variant.findById(variantId).session(session).exec();
}

/**
 * The default variant for a product — how a catalog card (no finish picker) adds to the bag.
 * Prefer an available variant, falling back to the first by creation order, so the card can add
 * even a product whose lead variant is momentarily sold out (the service still checks stock).
 */
export async function findDefaultVariant(
  productId: string,
  session: ClientSession,
): Promise<HydratedDocument<VariantDoc> | null> {
  return Variant.findOne({ productId }).sort({ available: -1, _id: 1 }).session(session).exec();
}

/** Derived on-hand for a variant: RECEIPT + RELEASE + ADJUST − RESERVE − SHIP (Article VIII.2). */
export async function computeAvailable(
  variantId: Types.ObjectId,
  session: ClientSession,
): Promise<number> {
  const rows = await StockMovement.aggregate<{ _id: StockMovementType; qty: number }>([
    { $match: { variantId } },
    { $group: { _id: '$type', qty: { $sum: '$quantity' } } },
  ]).session(session);

  const by = new Map(rows.map((row) => [row._id, row.qty]));
  const get = (type: StockMovementType): number => by.get(type) ?? 0;
  return get('RECEIPT') + get('RELEASE') + get('ADJUST') - get('RESERVE') - get('SHIP');
}

/**
 * Bump the per-variant lock so concurrent reservations of the same variant collide on one
 * document and are serialised (the loser retries the whole transaction). Not a stock count.
 */
export async function bumpStockLock(
  variantId: Types.ObjectId,
  session: ClientSession,
): Promise<void> {
  await StockLevel.updateOne({ variantId }, { $inc: { version: 1 } }, { upsert: true, session });
}

export interface MovementInput {
  variantId: Types.ObjectId;
  type: StockMovementType;
  quantity: number;
  reason: string;
  actor: string;
  cartKey?: string | null;
  expiresAt?: Date | null;
}

export async function insertMovement(input: MovementInput, session: ClientSession): Promise<void> {
  await StockMovement.create([{ cartKey: null, expiresAt: null, ...input }], { session });
}

export interface LineView {
  variant: VariantDoc;
  product: ProductDoc;
  media: MediaDoc | null;
}

/**
 * Load the current variant, product, and lead image for each cart line (for the cart view, and to
 * snapshot an order line). Pass the `session` to read inside a transaction — the order service
 * snapshots prices under the same session that re-keys the stock hold.
 */
export async function loadLineViews(
  variantIds: Types.ObjectId[],
  session?: ClientSession,
): Promise<Map<string, LineView>> {
  const variants = await Variant.find({ _id: { $in: variantIds } })
    .session(session ?? null)
    .exec();
  const productIds = [...new Set(variants.map((variant) => variant.productId.toString()))].map(
    (id) => new Types.ObjectId(id),
  );
  const products = await Product.find({ _id: { $in: productIds } })
    .session(session ?? null)
    .exec();
  const productById = new Map(products.map((product) => [product._id.toString(), product]));

  const leadMediaIds = products
    .map((product) => product.media[0])
    .filter((id): id is Types.ObjectId => id !== undefined);
  const media = await Media.find({ _id: { $in: leadMediaIds } })
    .session(session ?? null)
    .exec();
  const mediaById = new Map(media.map((item) => [item._id.toString(), item]));

  const views = new Map<string, LineView>();
  for (const variant of variants) {
    const product = productById.get(variant.productId.toString());
    if (!product) continue;
    const leadId = product.media[0];
    const lead = leadId ? (mediaById.get(leadId.toString()) ?? null) : null;
    views.set(variant._id.toString(), { variant, product, media: lead });
  }
  return views;
}

/** Non-empty carts whose reservation horizon has passed — the expiry job's work list. */
export function findExpiredCarts(now: Date, limit: number): Promise<CartDocument[]> {
  return Cart.find({ expiresAt: { $lt: now }, 'lines.0': { $exists: true } })
    .limit(limit)
    .exec();
}
