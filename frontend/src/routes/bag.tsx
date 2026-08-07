/**
 * Bag (full-screen view). Renders the SAME `CartView` as the bag surface — one list component,
 * only the container changes (design system §3.2). CartView owns the loading, error, and empty
 * states; the page-level entry crossfade is provided by the shell's route transition
 * (ShellRoute + AnimatePresence, docs/MOTION.md), so this route is just the scaffold.
 */
import type { MetaFunction } from 'react-router';
import { CartView } from '../features/cart/CartView.tsx';

export const handle = { title: 'Bag', breadcrumb: 'Your bag' };
export const meta: MetaFunction = () => [{ title: 'Bag — CartFlow' }];

export default function Bag(): React.JSX.Element {
  return (
    <main className="cf-page cf-bag-page">
      <p className="cf-kicker">Bag</p>
      <h1 className="cf-page-title">Your bag</h1>
      <CartView />
    </main>
  );
}
