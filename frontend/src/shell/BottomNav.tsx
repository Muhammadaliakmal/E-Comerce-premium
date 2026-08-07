/**
 * BottomNav — navigation ≤899px (hidden ≥900, where the SideRail takes over). Four 56px-tall
 * destinations at a 44px minimum target: the three shared NAV_DESTINATIONS plus a Search
 * action that opens the full-screen search overlay (design system §3.2: search is an
 * icon → overlay on small screens).
 */
import { Search } from 'lucide-react';
import { NavLink } from 'react-router';
import { NAV_DESTINATIONS } from './nav.ts';
import { useUIStore } from './ui-store.ts';

export function BottomNav(): React.JSX.Element {
  const openSearch = useUIStore((state) => state.openSearch);
  const [shop, ...rest] = NAV_DESTINATIONS;

  return (
    <nav className="cf-bottomnav" aria-label="Primary">
      {shop && (
        <NavLink to={shop.to} end={shop.end ?? false} className="cf-bottomnav-item">
          <shop.icon aria-hidden="true" strokeWidth={2} />
          {shop.label}
        </NavLink>
      )}

      <button type="button" className="cf-bottomnav-item" onClick={openSearch}>
        <Search aria-hidden="true" strokeWidth={2} />
        Search
      </button>

      {rest.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className="cf-bottomnav-item">
          <Icon aria-hidden="true" strokeWidth={2} />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
