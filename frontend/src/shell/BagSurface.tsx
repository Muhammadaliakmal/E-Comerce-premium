/**
 * BagSurface — the bag as a bottom sheet ≤899 and a right-hand pane ≥900, the SAME list in
 * both, only the container geometry changing (design system §3.2). Built on the native
 * <dialog> (`showModal`) so the focus trap, Escape, and focus restoration are free.
 *
 * The panel slides in/out on transform only (Article IV/V): `data-open` flips a frame after
 * the dialog is shown so the entry transition runs, and on close the dialog is not removed
 * until the slide-out transition ends — so both directions animate. The bag is empty until
 * the server cart lands in Stage 9; the empty state is the real, shippable surface.
 */
import { X } from 'lucide-react';
import { useEffect, useRef, type TransitionEvent } from 'react';
import { Link } from 'react-router';
import { EmptyState } from '../ui/EmptyState.tsx';
import { useUIStore } from './ui-store.ts';

export function BagSurface(): React.JSX.Element {
  const bagOpen = useUIStore((state) => state.bagOpen);
  const closeBag = useUIStore((state) => state.closeBag);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (bagOpen && !node.open) {
      node.showModal();
      // Two frames: let the shown-but-offscreen state commit, then transition it in.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => node.setAttribute('data-open', 'true')),
      );
    } else if (!bagOpen && node.open) {
      node.setAttribute('data-open', 'false'); // slide out; onTransitionEnd then closes it
    }
  }, [bagOpen]);

  // Close the dialog only once the slide-out transition has finished.
  function onTransitionEnd(event: TransitionEvent<HTMLDialogElement>): void {
    const node = ref.current;
    if (
      event.propertyName === 'transform' &&
      node?.getAttribute('data-open') === 'false' &&
      node.open
    ) {
      node.close();
    }
  }

  // Backdrop click and native close (Esc) both route back through the store.
  function onClick(event: React.MouseEvent<HTMLDialogElement>): void {
    if (event.target === ref.current) closeBag();
  }

  return (
    <dialog
      ref={ref}
      className="cf-bag"
      data-open="false"
      aria-label="Your bag"
      onClose={closeBag}
      onCancel={closeBag}
      onClick={onClick}
      onTransitionEnd={onTransitionEnd}
    >
      <div className="cf-bag-head">
        <span className="cf-bag-title">Your bag</span>
        <button type="button" className="cf-icon-btn" onClick={closeBag} aria-label="Close bag">
          <X aria-hidden="true" strokeWidth={2} />
        </button>
      </div>
      <div className="cf-bag-body">
        <EmptyState
          headline="Your bag is empty"
          action={
            <Link
              to="/"
              onClick={closeBag}
              className="btn btn-primary"
              style={{ alignSelf: 'flex-start' }}
            >
              Browse the catalog
            </Link>
          }
        >
          Nothing here yet. Add something well made and it will show up in the bag.
        </EmptyState>
      </div>
    </dialog>
  );
}
