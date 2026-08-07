import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import type { ProductSummary } from '@cartflow/contracts';
import { ProductCard } from './ProductCard.tsx';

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

afterEach(cleanup);

describe('ProductCard', () => {
  it('renders name, price, struck was-price, and badge, linking to the detail view', () => {
    render(
      <MemoryRouter>
        <ProductCard product={product} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Oak Chair')).toBeInTheDocument();
    expect(screen.getByText('$49.99')).toBeInTheDocument();
    expect(screen.getByText('$69.99')).toBeInTheDocument();
    expect(screen.getByText('New')).toBeInTheDocument();
    expect(screen.getByRole('link')).toHaveAttribute('href', '/product/oak-chair');
  });
});
