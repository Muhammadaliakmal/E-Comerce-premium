import type { Config } from '@react-router/dev/config';

/**
 * React Router 7 in framework mode with SSR on (Article II locks both). The app source
 * lives under `src/` (feature-sliced per Article VI), not the default `app/`, so point the
 * framework at it. Route modules, `root.tsx`, and `routes.ts` all resolve from here.
 */
export default {
  appDirectory: 'src',
  ssr: true,
} satisfies Config;
