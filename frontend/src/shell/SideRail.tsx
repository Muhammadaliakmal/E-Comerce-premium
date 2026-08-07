/**
 * SideRail — persistent navigation ≥900px (hidden below, where the BottomNav takes over via
 * container queries in shell.css). Collapsible 236 → 68px: the grid template morphs and the
 * labels fade first (design system §3.2). The rail and the bottom nav share NAV_DESTINATIONS
 * so they can never drift.
 */
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { NavLink } from 'react-router';
import { DEPARTMENTS, NAV_DESTINATIONS } from './nav.ts';
import { useUIStore } from './ui-store.ts';

export function SideRail(): React.JSX.Element {
  const collapsed = useUIStore((state) => state.railCollapsed);
  const toggleRail = useUIStore((state) => state.toggleRail);

  return (
    <nav className="cf-rail" aria-label="Primary">
      <div className="cf-rail-brand">
        <span
          aria-hidden="true"
          style={{ width: 20, height: 20, background: 'var(--cf-accent)', flex: 'none' }}
        />
        <span className="cf-rail-brand-label">CartFlow</span>
      </div>

      <div className="cf-rail-nav">
        {NAV_DESTINATIONS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end ?? false}
            className="cf-nav-item"
            {...(collapsed ? { title: label } : {})}
          >
            <Icon aria-hidden="true" strokeWidth={2} />
            <span className="cf-nav-label">{label}</span>
          </NavLink>
        ))}
      </div>

      {!collapsed && (
        <div className="cf-rail-departments">
          <p className="cf-rail-dept-title">Departments</p>
          {DEPARTMENTS.map((dept) => (
            <NavLink key={dept} to={`/?dept=${encodeURIComponent(dept)}`} className="cf-rail-dept">
              {dept}
            </NavLink>
          ))}
        </div>
      )}

      <div className="cf-rail-spacer" />

      <button
        type="button"
        className="cf-rail-collapse"
        onClick={toggleRail}
        aria-pressed={collapsed}
        aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
      >
        {collapsed ? (
          <PanelLeftOpen aria-hidden="true" strokeWidth={2} />
        ) : (
          <>
            <PanelLeftClose aria-hidden="true" strokeWidth={2} />
            <span className="cf-nav-label">Collapse</span>
          </>
        )}
      </button>
    </nav>
  );
}
