/**
 * Dialog & Sheet — both built on the native <dialog> element, which gives a focus trap,
 * Escape-to-close, and focus restoration to the trigger for free (Stage 2 requirement).
 * `open` drives showModal()/close(); a native close (Esc, backdrop) calls onClose so the
 * parent state stays in sync. The title is wired via aria-labelledby.
 *
 * The Motion-library hinge/slide entry (Article IV) is layered on in Stage 3/4; here the
 * element simply shows and hides, so the primitive is complete and testable on its own.
 */
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface BaseProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

function NativeOverlay({
  open,
  onClose,
  title,
  children,
  variant,
}: BaseProps & { variant: 'dialog' | 'sheet' }): React.JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    else if (!open && node.open) node.close();
  }, [open]);

  // Close on backdrop click: the ::backdrop registers clicks on the <dialog> itself.
  function onClick(event: React.MouseEvent<HTMLDialogElement>): void {
    if (event.target === ref.current) onClose();
  }

  return (
    <dialog
      ref={ref}
      className={variant}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={onClose}
      onClick={onClick}
    >
      <div className={`${variant}-body`}>
        <h2
          id={titleId}
          style={{
            fontSize: 'var(--font-size-h2)',
            fontWeight: 'var(--font-weight-heavy)',
            letterSpacing: 'var(--letter-spacing-h2)',
            marginBottom: 'var(--space-4)',
          }}
        >
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

export function Dialog(props: BaseProps): React.JSX.Element {
  return <NativeOverlay {...props} variant="dialog" />;
}

export function Sheet(props: BaseProps): React.JSX.Element {
  return <NativeOverlay {...props} variant="sheet" />;
}
