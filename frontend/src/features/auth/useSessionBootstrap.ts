/**
 * Session bootstrap — on the client, once per load, exchange the httpOnly refresh cookie for a
 * fresh access token and user so a hard reload stays signed in (the token itself is never
 * persisted — Article IX). Runs only in an effect, so it never fires during SSR; a failed or
 * absent cookie resolves to no session and the app renders signed out. Idempotent via a ref.
 */
import { useEffect, useRef } from 'react';
import { refresh } from './api.ts';
import { useAuthStore } from './store.ts';

export function useSessionBootstrap(): void {
  const setSession = useAuthStore((state) => state.setSession);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let cancelled = false;
    void refresh().then((result) => {
      if (!cancelled && result) setSession(result.user, result.accessToken);
    });
    return () => {
      cancelled = true;
    };
  }, [setSession]);
}
