import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ProductSummary } from '@cartflow/contracts';
import { ProductCard } from './ProductCard.tsx';
import { ToastProvider } from '../../ui/Toast.tsx';

const product: ProductSummary = {
  id: 'p_1',
  slug: 'oak-chair',
  name: 'Oak Chair',
  kicker: 'Seating',
  priceMinor: 4999,
  wasPriceMinor: 6999,
  currency: 'USD',
  badge: 'New',
  category: { slug: 'seating', name: 'Seating' },
  finishes: ['oak'],
  available: true,
  image: {
    id: 'm1',
    alt: 'Oak chair',
    width: 800,
    height: 1000,
    sources: { avif: null, webp: null, jpeg: '/img.jpg' },
  },
};

function renderCard(p: ProductSummary = product): void {
  // ProductCard's add bar uses the cart mutations + toast, so both providers are required.
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <ProductCard product={p} />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

afterEach(cleanup);

describe('ProductCard', () => {
  it('renders name, price, struck was-price, and badge, linking to the detail view', () => {
    renderCard();

    expect(screen.getByText('Oak Chair')).toBeInTheDocument();
    expect(screen.getByText('$49.99')).toBeInTheDocument();
    expect(screen.getByText('$69.99')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
    // The tile and the meta both link to the detail view.
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('href', '/product/oak-chair');
    }
  });

  it('offers a direct add-to-bag action for an available product', () => {
    renderCard();
    expect(screen.getByRole('button', { name: 'Add to bag' })).toBeInTheDocument();
  });

  it('shows sold out instead of an add action when unavailable', () => {
    renderCard({ ...product, available: false });
    expect(screen.queryByRole('button', { name: 'Add to bag' })).not.toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
  });
});
