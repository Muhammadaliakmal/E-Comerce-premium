import { create } from 'zustand';

/**
 * Ephemeral UI state (Article II: Zustand is for UI/ephemeral only, never a server-data
 * cache). Holds only the shell's transient chrome state — whether the bag surface is open,
 * whether the side rail is collapsed, whether the mobile search overlay is open. None of it
 * is persisted or fetched; on SSR it renders from these defaults and never mutates.
 */
interface UIState {
  bagOpen: boolean;
  railCollapsed: boolean;
  searchOpen: boolean;
  openBag: () => void;
  closeBag: () => void;
  toggleRail: () => void;
  openSearch: () => void;
  closeSearch: () => void;
}

export const useUIStore = create<UIState>((set) => ({
  bagOpen: false,
  railCollapsed: false,
  searchOpen: false,
  openBag: () => set({ bagOpen: true }),
  closeBag: () => set({ bagOpen: false }),
  toggleRail: () => set((state) => ({ railCollapsed: !state.railCollapsed })),
  openSearch: () => set({ searchOpen: true }),
  closeSearch: () => set({ searchOpen: false }),
}));
