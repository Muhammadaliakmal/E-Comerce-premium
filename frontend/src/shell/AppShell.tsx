/**
 * AppShell — the persistent chrome around every routed view: skip link, side rail (≥900) /
 * bottom nav (≤899), top bar, the main content region, and the two overlays (bag, search).
 * The rail/nav swap is pure CSS container queries (shell.css), so resizing morphs the layout
 * without remounting the view — scroll, filters, and step state survive the reflow.
 *
 * `container-type: inline-size` lives on `.cf-shell`; the routed view is passed as children
 * (ShellRoute wraps it in route-transition choreography). The bag and search overlays render
 * INSIDE `.cf-shell` so their `@container app` rules resolve against the shell's width — the
 * bag reads the shell to switch bottom-sheet ≤899 ↔ right-pane ≥900. They open with the
 * native `<dialog>` `showModal()`, so the top layer positions them against the viewport
 * regardless of the container establishing a containing block.
 */
import type { ReactNode } from 'react';
import { BagSurface } from './BagSurface.tsx';
import { BottomNav } from './BottomNav.tsx';
import { SearchOverlay } from './SearchOverlay.tsx';
import { SideRail } from './SideRail.tsx';
import { TopBar } from './TopBar.tsx';
import { useUIStore } from './ui-store.ts';

export function AppShell({ children }: { children: ReactNode }): React.JSX.Element {
  const railCollapsed = useUIStore((state) => state.railCollapsed);

  return (
    <>
      <a href="#cf-main" className="cf-skip">
        Skip to content
      </a>

      <div className="cf-shell" data-rail={railCollapsed ? 'collapsed' : 'expanded'}>
        <div className="cf-shell-grid">
          <SideRail />
          <div className="cf-main">
            <TopBar />
            <main id="cf-main" className="cf-view" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
        <BottomNav />

        <BagSurface />
        <SearchOverlay />
      </div>
    </>
  );
}
