/**
 * Auth session store — the signed-in user and the in-memory access token (Article II:
 * Zustand for ephemeral client state only). The token is deliberately NOT persisted: on a
 * hard reload the session is re-derived from the httpOnly refresh cookie, never from storage
 * (Article IX). Until that silent-refresh bootstrap lands, a reload signs the tab out.
 */
import { create } from 'zustand';
import type { PublicUser } from '@cartflow/contracts';

interface AuthState {
  user: PublicUser | null;
  accessToken: string | null;
  setSession: (user: PublicUser, accessToken: string) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  setSession: (user, accessToken) => set({ user, accessToken }),
  clearSession: () => set({ user: null, accessToken: null }),
}));
