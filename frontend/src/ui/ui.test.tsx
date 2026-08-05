/**
 * Primitive behaviour tests — the accessibility and interaction contracts that the
 * showcase demonstrates visually. Rendered through Testing Library so we assert on roles
 * and announced state, not implementation details.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Button, Chip, Field, Segmented, Stepper } from './index.ts';
import { ToastProvider, useToast } from './Toast.tsx';

afterEach(cleanup);

describe('Button', () => {
  it('fires onClick and reflects the loading state as aria-busy', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledOnce();

    rerender(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
  });

  it('does not fire when disabled', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Nope
      </Button>,
    );
    await user.click(screen.getByRole('button', { name: 'Nope' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Stepper', () => {
  function Harness(): React.JSX.Element {
    const [n, setN] = useState(1);
    return <Stepper ariaLabel="Quantity" value={n} onChange={setN} min={1} max={3} />;
  }

  it('clamps at the bounds and announces the value via spinbutton', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const spin = screen.getByRole('spinbutton', { name: 'Quantity' });
    expect(spin).toHaveAttribute('aria-valuenow', '1');
    expect(screen.getByRole('button', { name: 'Decrease' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Increase' }));
    await user.click(screen.getByRole('button', { name: 'Increase' }));
    expect(spin).toHaveAttribute('aria-valuenow', '3');
    expect(screen.getByRole('button', { name: 'Increase' })).toBeDisabled();
  });
});

describe('Segmented', () => {
  function Harness(): React.JSX.Element {
    const [v, setV] = useState<'a' | 'b'>('a');
    return (
      <Segmented
        ariaLabel="Pick"
        value={v}
        onChange={setV}
        options={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B' },
        ]}
      />
    );
  }

  it('moves selection with the arrow keys', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const a = screen.getByRole('tab', { name: 'A' });
    expect(a).toHaveAttribute('aria-selected', 'true');
    a.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'B' })).toHaveAttribute('aria-selected', 'true');
  });
});

describe('Field', () => {
  it('associates the label and announces the error', () => {
    render(<Field label="Email" error="Required" />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Required');
  });
});

describe('Chip', () => {
  it('reflects the pressed state', () => {
    render(
      <Chip pressed onClick={() => {}}>
        Oak
      </Chip>,
    );
    expect(screen.getByRole('button', { name: 'Oak' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('Toast', () => {
  function Trigger(): React.JSX.Element {
    const { toast } = useToast();
    return <Button onClick={() => toast('Order placed')}>Go</Button>;
  }

  it('announces the message in the single polite live region', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Go' }));
    expect(await screen.findByText('Order placed')).toBeInTheDocument();
  });
});
