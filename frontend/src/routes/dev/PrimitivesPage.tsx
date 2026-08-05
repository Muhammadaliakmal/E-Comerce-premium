/**
 * /dev/primitives — the Stage 2 proof surface. Every primitive in every variant and
 * state, exercisable by keyboard, in light and dark (toggle top-right). This is the axe
 * and visual-regression target; no page-level component is built yet (Stage 2 exit).
 */
import { useState } from 'react';
import { Search } from 'lucide-react';
import { useTheme } from '../../app/theme/ThemeProvider.tsx';
import {
  Button,
  Card,
  Chip,
  Dialog,
  Field,
  Rule,
  Segmented,
  Sheet,
  Skeleton,
  Stepper,
  Tag,
  Tile,
  useToast,
} from '../../ui/index.ts';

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
        style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-4)', alignItems: 'center' }}
      >
        {children}
      </div>
    </section>
  );
}

export function PrimitivesPage(): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [qty, setQty] = useState(1);
  const [size, setSize] = useState<'s' | 'm' | 'l'>('m');
  const [chip, setChip] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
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
            Stage 2 · Primitives
          </p>
          <h1
            style={{
              fontSize: 'var(--font-size-display)',
              fontWeight: 'var(--font-weight-black)',
              letterSpacing: 'var(--letter-spacing-display)',
              lineHeight: 'var(--line-height-display)',
            }}
          >
            Component vocabulary
          </h1>
        </div>
        <Button variant="primary" onClick={toggleTheme}>
          Theme: {theme}
        </Button>
      </header>

      <Section title="Button">
        <Button variant="primary">Add to bag</Button>
        <Button variant="secondary">Continue</Button>
        <Button variant="ghost">Cancel</Button>
        <Button variant="primary" loading>
          Placing
        </Button>
        <Button variant="primary" disabled>
          Sold out
        </Button>
        <Button variant="icon" aria-label="Search">
          <Search size={20} aria-hidden />
        </Button>
      </Section>

      <Section title="Button — block">
        <div style={{ width: 320 }}>
          <Button variant="primary" block>
            Place order
          </Button>
        </div>
      </Section>

      <Section title="Tag & Chip">
        <Tag>New</Tag>
        <Tag accent>−20%</Tag>
        <Chip pressed={chip} onClick={() => setChip((v) => !v)}>
          Oak
        </Chip>
        <Chip pressed={!chip} onClick={() => setChip((v) => !v)}>
          Walnut
        </Chip>
      </Section>

      <Section title="Field">
        <div style={{ width: 320 }}>
          <Field
            label="Email"
            type="email"
            placeholder="you@example.com"
            hint="We never share it."
          />
        </div>
        <div style={{ width: 320 }}>
          <Field label="Card name" defaultValue="" error="Enter the name on the card." />
        </div>
      </Section>

      <Section title="Segmented & Stepper">
        <Segmented
          ariaLabel="Size"
          value={size}
          onChange={setSize}
          options={[
            { value: 's', label: 'S' },
            { value: 'm', label: 'M' },
            { value: 'l', label: 'L' },
          ]}
        />
        <Stepper ariaLabel="Quantity" value={qty} onChange={setQty} />
      </Section>

      <Section title="Card & Tile">
        <Card style={{ width: 220 }}>
          <Tile />
          <p style={{ marginTop: 'var(--space-3)', fontWeight: 'var(--font-weight-bold)' }}>
            Oak dining chair
          </p>
          <p style={{ color: 'var(--cf-muted)' }}>$149.00</p>
        </Card>
      </Section>

      <Section title="Skeleton">
        <div
          style={{ width: 220, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}
        >
          <Skeleton height={264} />
          <Skeleton height={16} width="70%" />
          <Skeleton height={16} width="40%" />
        </div>
      </Section>

      <Section title="Overlays & Toast">
        <Button variant="secondary" onClick={() => setDialogOpen(true)}>
          Open dialog
        </Button>
        <Button variant="secondary" onClick={() => setSheetOpen(true)}>
          Open sheet
        </Button>
        <Button variant="primary" onClick={() => toast('Order placed')}>
          Fire toast
        </Button>
      </Section>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} title="Remove item?">
        <p style={{ color: 'var(--cf-muted)', marginBottom: 'var(--space-4)' }}>
          This takes the item out of your bag. You can add it again anytime.
        </p>
        <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
          <Button variant="ghost" onClick={() => setDialogOpen(false)}>
            Keep it
          </Button>
          <Button variant="primary" onClick={() => setDialogOpen(false)}>
            Remove
          </Button>
        </div>
      </Dialog>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Your bag">
        <p style={{ color: 'var(--cf-muted)', marginBottom: 'var(--space-4)' }}>
          The same list renders here in the sheet and in the side pane — only the container changes.
        </p>
        <Button variant="primary" block onClick={() => setSheetOpen(false)}>
          Checkout
        </Button>
      </Sheet>
    </main>
  );
}
