/**
 * Checkout step bar (Article IV — CubeTrack): the three progress segments are the faces of one
 * solid. Advancing a step rotates the cube on X to the next face, so the fill reads as a physical
 * panel turning into place, not a crossfade. Each face shows the full three-segment bar at that
 * step's progress — completed and current segments carry the solid ink fill (Article III.5),
 * labels flush left (Article III.4). A visually-hidden live region announces the step for AT.
 */
import { CubeTrack } from '../../depth/CubeTrack.tsx';

export interface CheckoutStep {
  id: string;
  label: string;
}

/** One face: the whole bar with segments 0..activeUpTo filled. */
function SegmentRow({
  steps,
  activeUpTo,
}: {
  steps: CheckoutStep[];
  activeUpTo: number;
}): React.JSX.Element {
  return (
    <ol className="cf-step-segments">
      {steps.map((step, i) => {
        const state = i < activeUpTo ? 'done' : i === activeUpTo ? 'current' : 'upcoming';
        return (
          <li key={step.id} className="cf-step-segment" data-state={state}>
            <span className="cf-step-index">{i + 1}</span>
            <span className="cf-step-label">{step.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function StepBar({
  steps,
  current,
}: {
  steps: CheckoutStep[];
  current: number;
}): React.JSX.Element {
  const faces = steps.map((_, i) => <SegmentRow key={i} steps={steps} activeUpTo={i} />);
  const active = steps[current];
  return (
    <div className="cf-step-bar" role="group" aria-label="Checkout progress">
      <CubeTrack index={current} faces={faces} height={64} />
      <p className="cf-visually-hidden" aria-live="polite">
        {active ? `Step ${current + 1} of ${steps.length}: ${active.label}` : ''}
      </p>
    </div>
  );
}
