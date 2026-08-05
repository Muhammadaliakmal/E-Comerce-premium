/**
 * Stepper — a quantity control: −, a live tabular value, +. The value is a `spinbutton`
 * with aria-valuenow/min/max so screen readers announce it; the ± buttons clamp to the
 * bounds and disable at the edges. 44px targets throughout (Article III.9).
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 99,
  ariaLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  ariaLabel: string;
}): React.JSX.Element {
  const clamp = (n: number): number => Math.min(max, Math.max(min, n));
  return (
    <div className="stepper">
      <button
        type="button"
        aria-label="Decrease"
        disabled={value <= min}
        onClick={() => onChange(clamp(value - 1))}
      >
        −
      </button>
      <span
        className="stepper-value"
        role="spinbutton"
        aria-label={ariaLabel}
        aria-valuenow={value}
        aria-valuemin={min}
        aria-valuemax={max}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase"
        disabled={value >= max}
        onClick={() => onChange(clamp(value + 1))}
      >
        +
      </button>
    </div>
  );
}
