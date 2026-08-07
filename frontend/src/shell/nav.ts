import { ShoppingBag, Store, User, type LucideIcon } from 'lucide-react';

export interface NavDestination {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Match the path exactly (used for the index "/" so it isn't active everywhere). */
  end?: boolean;
}

/**
 * Primary navigation destinations, shared verbatim by the side rail (≥900) and the bottom
 * nav (≤899) so the two never drift. The bottom nav adds a Search action to reach four
 * tabs; Search is an overlay, not a route, so it lives in the nav components, not here.
 */
export const NAV_DESTINATIONS: readonly NavDestination[] = [
  { to: '/', label: 'Shop', icon: Store, end: true },
  { to: '/bag', label: 'Bag', icon: ShoppingBag },
  { to: '/account', label: 'Account', icon: User },
];

/** Department facets shown in the rail below the primary nav (real values arrive Stage 8). */
export const DEPARTMENTS: readonly string[] = ['Kitchen', 'Desk', 'Bath', 'Lighting', 'Storage'];
