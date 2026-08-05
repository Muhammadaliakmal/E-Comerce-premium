/**
 * /dev/motion — the Stage 3 proof surface. Demonstrates entry cascade, card hover-lift
 * (transform) with its opacity shadow layer, button press, the sheet hinge, the badge pop,
 * and toast. Toggling the OS "reduce motion" setting collapses every transform while
 * keeping opacity — driven by the app-level MotionConfig + useReducedMotion.
 */
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useTheme } from '../../app/theme/ThemeProvider.tsx';
import { Stagger } from '../../motion/Stagger.tsx';
import { badgePop, card, cardShadow, sheet } from '../../motion/variants.ts';
import { Button, Rule, useToast } from '../../ui/index.ts';

function LiftCard({ label }: { label: string }): React.JSX.Element {
  return (
    <motion.div
      initial="rest"
      whileHover="hover"
      whileTap="tap"
      animate="rest"
      variants={card}
      style={{ position: 'relative', width: 200 }}
    >
      {/* Elevation is an opacity-crossfaded layer, not an animated box-shadow (Article IV). */}
      <motion.div
        aria-hidden
        variants={cardShadow}
        style={{ position: 'absolute', inset: 0, boxShadow: 'var(--shadow-lg)' }}
      />
      <div
        className="card"
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
        }}
      >
        <div className="tile" style={{ aspectRatio: '4 / 3' }} />
        <p style={{ fontWeight: 'var(--font-weight-bold)' }}>{label}</p>
        <p style={{ color: 'var(--cf-muted)' }}>$149.00</p>
      </div>
    </motion.div>
  );
}

function BadgeDemo(): React.JSX.Element {
  const [count, setCount] = useState(0);
  return (
    <div style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'center' }}>
      <Button variant="primary" onClick={() => setCount((c) => c + 1)}>
        Add to bag
      </Button>
      <motion.span
        key={count}
        variants={badgePop}
        initial="rest"
        animate={count > 0 ? 'pop' : 'rest'}
        aria-live="polite"
        style={{
          minWidth: 28,
          height: 28,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--cf-accent-cta)',
          color: 'var(--cf-on-accent)',
          fontWeight: 'var(--font-weight-black)',
          fontSize: 'var(--font-size-small)',
        }}
      >
        {count}
      </motion.span>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <h2
        style={{
          fontSize: 'var(--font-size-h2)',
          fontWeight: 'var(--font-weight-heavy)',
          letterSpacing: 'var(--letter-spacing-h2)',
        }}
      >
        {title}
      </h2>
      <Rule major />
      <div
        style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)', alignItems: 'center' }}
      >
        {children}
      </div>
    </section>
  );
}

export function MotionPage(): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const reduced = useReducedMotion();
  const [sheetOpen, setSheetOpen] = useState(false);

  return (
    <main
      style={{
        maxWidth: 1100,
        margin: '0 auto',
        padding: 'var(--space-8) var(--space-6)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-8)',
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <p
            style={{
              fontSize: 'var(--font-size-label)',
              fontWeight: 'var(--font-weight-bold)',
              letterSpacing: 'var(--letter-spacing-label)',
              textTransform: 'uppercase',
              color: 'var(--cf-muted)',
            }}
          >
            Stage 3 · Motion · reduced-motion is {reduced ? 'ON' : 'off'}
          </p>
          <h1
            style={{
              fontSize: 'var(--font-size-display)',
              fontWeight: 'var(--font-weight-black)',
              letterSpacing: 'var(--letter-spacing-display)',
              lineHeight: 'var(--line-height-display)',
            }}
          >
            Motion core
          </h1>
        </div>
        <Button variant="primary" onClick={toggleTheme}>
          Theme: {theme}
        </Button>
      </header>

      <Section title="Entry cascade (30ms, reading order)">
        <Stagger style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          {['One', 'Two', 'Three', 'Four', 'Five'].map((n) => (
            <div key={n} className="card" style={{ minWidth: 96, textAlign: 'left' }}>
              {n}
            </div>
          ))}
        </Stagger>
      </Section>

      <Section title="Hover lifts, press scales">
        <LiftCard label="Oak dining chair" />
        <Button variant="secondary">Press me</Button>
      </Section>

      <Section title="Badge pop (spring) & toast">
        <BadgeDemo />
        <Button variant="primary" onClick={() => toast('Order placed')}>
          Fire toast
        </Button>
      </Section>

      <Section title="Sheet hinge">
        <Button variant="secondary" onClick={() => setSheetOpen(true)}>
          Open sheet
        </Button>
      </Section>

      <AnimatePresence>
        {sheetOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheetOpen(false)}
              style={{
                position: 'fixed',
                inset: 0,
                background: 'rgb(0 0 0 / 0.44)',
                zIndex: 'var(--z-scrim)',
              }}
            />
            <motion.div
              role="dialog"
              aria-label="Demo sheet"
              variants={sheet}
              initial="hidden"
              animate="show"
              exit="exit"
              style={{
                position: 'fixed',
                left: 0,
                right: 0,
                bottom: 0,
                transformOrigin: 'bottom',
                background: 'var(--cf-surface)',
                borderTop: '2px solid var(--cf-line)',
                padding: 'var(--space-6)',
                zIndex: 'var(--z-sheet)',
              }}
            >
              <p style={{ marginBottom: 'var(--space-4)' }}>
                The sheet hinges in from the bottom edge.
              </p>
              <Button variant="primary" onClick={() => setSheetOpen(false)}>
                Close
              </Button>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </main>
  );
}
