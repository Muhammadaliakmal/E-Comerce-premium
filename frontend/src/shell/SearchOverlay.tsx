/**
 * SearchOverlay — the full-screen search on small containers (design system §3.2: search is
 * an icon → overlay ≤599). Built on the Dialog primitive (focus trap + Escape + restore).
 * Submitting writes the query to the URL via the one URL-state helper, so the catalog reads
 * it back — the same path the inline top-bar field takes.
 */
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { Button, Dialog, Field } from '../ui/index.ts';
import { useUIStore } from './ui-store.ts';

export function SearchOverlay(): React.JSX.Element {
  const searchOpen = useUIStore((state) => state.searchOpen);
  const closeSearch = useUIStore((state) => state.closeSearch);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  function onSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    closeSearch();
    navigate(query.trim() ? `/?q=${encodeURIComponent(query.trim())}` : '/');
  }

  return (
    <Dialog open={searchOpen} onClose={closeSearch} title="Search">
      <form
        onSubmit={onSubmit}
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
      >
        <Field
          label="Search the catalog"
          name="q"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Try “oak chair”"
          autoFocus
        />
        <Button type="submit" variant="primary" block>
          Search
        </Button>
      </form>
    </Dialog>
  );
}
