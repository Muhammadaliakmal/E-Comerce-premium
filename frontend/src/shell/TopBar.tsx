/**
 * TopBar — present at every size: breadcrumb + screen title (from each route's `handle`),
 * a search field (≥600; an icon that opens the overlay below), the theme toggle, and the bag
 * button whose badge is announced politely (Article X). Search submits to the URL (`?q=`),
 * exercising the one URL-state helper, so the catalog can read it back.
 */
import { Moon, Search, ShoppingBag, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import { useState, type FormEvent } from 'react';
import { useMatches, useNavigate } from 'react-router';
import { useCart } from '../features/cart/queries.ts';
import { useTheme } from '../app/theme/ThemeProvider.tsx';
import { useUIStore } from './ui-store.ts';

interface RouteHandle {
  title: string;
  breadcrumb: string;
}

function isRouteHandle(value: unknown): value is RouteHandle {
  return (
    typeof value === 'object' &&
    value !== null &&
    'title' in value &&
    typeof (value as RouteHandle).title === 'string'
  );
}

export function TopBar(): React.JSX.Element {
  const { theme, toggleTheme } = useTheme();
  const cart = useCart();
  const bagCount = cart.data?.count ?? 0;
  const openBag = useUIStore((state) => state.openBag);
  const openSearch = useUIStore((state) => state.openSearch);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const matches = useMatches();
  const active = [...matches].reverse().find((match) => isRouteHandle(match.handle));
  const handle = active && isRouteHandle(active.handle) ? active.handle : null;
  const title = handle?.title ?? 'CartFlow';
  const breadcrumb = handle?.breadcrumb ?? 'CartFlow';

  function onSearch(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    navigate(query.trim() ? `/?q=${encodeURIComponent(query.trim())}` : '/');
  }

  return (
    <header className="cf-topbar">
      <div className="cf-topbar-titles">
        <span className="cf-breadcrumb">{breadcrumb}</span>
        <span className="cf-topbar-title">{title}</span>
      </div>

      <form className="cf-topbar-search" role="search" onSubmit={onSearch}>
        <Search aria-hidden="true" strokeWidth={2} width={18} height={18} />
        <input
          type="search"
          name="q"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the catalog"
          aria-label="Search the catalog"
        />
      </form>

      <button
        type="button"
        className="cf-icon-btn cf-search-icon"
        onClick={openSearch}
        aria-label="Search"
      >
        <Search aria-hidden="true" strokeWidth={2} />
      </button>

      <button
        type="button"
        className="cf-icon-btn"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      >
        {theme === 'dark' ? (
          <Sun aria-hidden="true" strokeWidth={2} />
        ) : (
          <Moon aria-hidden="true" strokeWidth={2} />
        )}
      </button>

      <button
        type="button"
        id="cf-bag-anchor"
        className="cf-icon-btn"
        onClick={openBag}
        aria-label={bagCount > 0 ? `Open bag, ${bagCount} items` : 'Open bag'}
      >
        <ShoppingBag aria-hidden="true" strokeWidth={2} />
        <span className="cf-bag-badge" aria-live="polite" hidden={bagCount === 0}>
          {/* Keyed on the count so each change replays the spring pop (Article V). The scale
              animation collapses under prefers-reduced-motion via the global MotionConfig. */}
          {bagCount > 0 ? (
            <motion.span
              key={bagCount}
              initial={{ scale: 1 }}
              animate={{ scale: [1, 1.18, 1] }}
              transition={{ duration: 0.32 }}
            >
              {bagCount}
            </motion.span>
          ) : null}
        </span>
      </button>
    </header>
  );
}
