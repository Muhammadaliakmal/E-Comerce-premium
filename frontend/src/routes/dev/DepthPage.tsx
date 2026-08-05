/**
 * /dev/depth — the Stage 4 proof surface (Article IV). It demonstrates the whole depth
 * grammar with flat planes moving in real perspective, never lighting effects:
 *
 *   - TiltPlane      a card tipping ≤6° toward the pointer, springing back to rest
 *   - DepthScene +   scroll-linked translateZ parallax: rules sit back, tiles mid, type
 *     DepthLayer     forward, all under one shared perspective
 *   - HingePanel     a panel entering on the rotateX(8deg)→0 hinge from its bottom edge
 *   - CubeTrack      process steps as faces of one solid, rotating on X between them
 *   - TurntableViewer the signature R3F turntable behind the Capable3D gate + lazy chunk
 *
 * Toggling the OS "reduce motion" setting collapses every transform to opacity and disables
 * the 3D canvas — the page stays complete and legible, which is the acceptance test that
 * depth is an enhancement, not a dependency.
 */
import { useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { useTheme } from '../../app/theme/ThemeProvider.tsx';
import {
  CubeTrack,
  DepthLayer,
  DepthScene,
  HingePanel,
  TiltPlane,
  TurntableViewer,
} from '../../depth/index.ts';
import { Button, Rule } from '../../ui/index.ts';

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
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-6)' }}>{children}</div>
    </section>
  );
}

function TiltDemo(): React.JSX.Element {
  return (
    <TiltPlane className="card" style={{ width: 240 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        <div className="tile" style={{ aspectRatio: '4 / 5' }} />
        <p style={{ fontWeight: 'var(--font-weight-bold)' }}>Oak dining chair</p>
        <p style={{ color: 'var(--cf-muted)' }}>$149.00</p>
      </div>
    </TiltPlane>
  );
}

function ParallaxDemo(): React.JSX.Element {
  return (
    <DepthScene
      style={{
        position: 'relative',
        width: '100%',
        height: 240,
        overflow: 'hidden',
        border: '1px solid var(--cf-hair)',
        display: 'grid',
        placeItems: 'center',
      }}
    >
      <DepthLayer z={-60} style={{ position: 'absolute', inset: 0 }}>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage:
              'repeating-linear-gradient(0deg, transparent 0 39px, var(--cf-hair) 39px 40px), repeating-linear-gradient(90deg, transparent 0 39px, var(--cf-hair) 39px 40px)',
          }}
        />
      </DepthLayer>
      <DepthLayer z={0}>
        <div className="tile" style={{ width: 120, height: 120 }} />
      </DepthLayer>
      <DepthLayer z={40}>
        <p
          style={{
            fontSize: 'var(--font-size-h2)',
            fontWeight: 'var(--font-weight-black)',
            letterSpacing: 'var(--letter-spacing-h2)',
          }}
        >
          Depth
        </p>
      </DepthLayer>
    </DepthScene>
  );
}

function HingeDemo(): React.JSX.Element {
  // A changing key remounts the panel so the hinge entry replays on demand.
  const [key, setKey] = useState(0);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', width: 320 }}>
      <Button variant="secondary" onClick={() => setKey((k) => k + 1)}>
        Replay hinge
      </Button>
      <HingePanel
        key={key}
        className="card"
        style={{ background: 'var(--cf-surface)', borderTop: '2px solid var(--cf-line)' }}
      >
        <p>The panel hinges in from its bottom edge, like a physical sheet dropping into place.</p>
      </HingePanel>
    </div>
  );
}

function CubeDemo(): React.JSX.Element {
  const steps = ['Address', 'Delivery', 'Payment'];
  const [index, setIndex] = useState(0);
  const faces = steps.map((label, i) => (
    <span
      key={label}
      style={{
        fontSize: 'var(--font-size-h3)',
        fontWeight: 'var(--font-weight-heavy)',
        color: i === index ? 'var(--cf-accent-press)' : 'var(--cf-muted)',
      }}
    >
      {`${i + 1}. ${label}`}
    </span>
  ));
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', width: 320 }}>
      <div
        style={{ borderBottom: '2px solid var(--cf-line)' }}
        aria-live="polite"
        aria-label={`Step ${index + 1} of ${steps.length}: ${steps[index]}`}
      >
        <CubeTrack index={index} faces={faces} />
      </div>
      <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
        <Button
          variant="secondary"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          Back
        </Button>
        <Button
          variant="primary"
          disabled={index === steps.length - 1}
          onClick={() => setIndex((i) => Math.min(steps.length - 1, i + 1))}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export function DepthPage(): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const reduced = useReducedMotion();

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
            Stage 4 · Depth · reduced-motion is {reduced ? 'ON' : 'off'}
          </p>
          <h1
            style={{
              fontSize: 'var(--font-size-display)',
              fontWeight: 'var(--font-weight-black)',
              letterSpacing: 'var(--letter-spacing-display)',
              lineHeight: 'var(--line-height-display)',
            }}
          >
            Depth and 3D core
          </h1>
        </div>
        <Button variant="primary" onClick={toggleTheme}>
          Theme: {theme}
        </Button>
      </header>

      <Section title="Plane tilt (≤6°, pointer-driven)">
        <TiltDemo />
        <TiltDemo />
      </Section>

      <Section title="Depth parallax (scroll-linked translateZ)">
        <ParallaxDemo />
      </Section>

      <Section title="Hinge (rotateX 8° → 0, from the bottom edge)">
        <HingeDemo />
      </Section>

      <Section title="Cube track (steps are faces of one solid)">
        <CubeDemo />
      </Section>

      <Section title="Turntable (the signature — R3F, gated and lazy)">
        <div style={{ width: 360, maxWidth: '100%' }}>
          <TurntableViewer alt="Demo product turntable" />
        </div>
      </Section>
    </main>
  );
}
