import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';

/**
 * The one URL-state helper for the app (Article VI: every list view is URL-driven — filters,
 * sort, page, and search live in the query string so state is shareable and back/forward
 * work). Chosen here in Stage 5 over `nuqs` (a new dependency) because a typed wrapper over
 * React Router's own `useSearchParams` needs nothing beyond the router already locked in.
 *
 * Pass a STABLE `defaults` object (define it at module scope, not inline) — a value equal to
 * its default is written as an absent param, keeping URLs clean and shareable.
 */
export function useTypedSearchParams<T extends Record<string, string>>(
  defaults: T,
): readonly [T, (next: Partial<T>) => void] {
  const [params, setParams] = useSearchParams();

  const values = useMemo(() => {
    const out = { ...defaults };
    for (const key of Object.keys(defaults) as (keyof T & string)[]) {
      const raw = params.get(key);
      if (raw !== null) out[key] = raw as T[keyof T & string];
    }
    return out;
  }, [params, defaults]);

  const set = useCallback(
    (next: Partial<T>) => {
      setParams(
        (prev) => {
          const sp = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(next)) {
            if (value === undefined || value === '' || value === defaults[key]) sp.delete(key);
            else sp.set(key, value);
          }
          return sp;
        },
        { replace: false },
      );
    },
    [setParams, defaults],
  );

  return [values, set] as const;
}
