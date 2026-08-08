import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

/**
 * Route map (Stage 5). The four commerce screens plus account live inside the app shell
 * (side rail / bottom nav / top bar / bag surface); auth and the /dev proof surfaces are
 * standalone, full-bleed layouts. The splat is the 404. Content is placeholder until each
 * domain is built API-first from Stage 8 (per docs/PLAN.md's ordering).
 */
export default [
  layout('shell/ShellRoute.tsx', [
    index('routes/catalog.tsx'),
    route('product/:slug', 'routes/product.tsx'),
    route('bag', 'routes/bag.tsx'),
    route('checkout', 'routes/checkout.tsx'),
    route('order/:id', 'routes/order.$id.tsx'),
    route('account', 'routes/account.tsx'),
  ]),

  // Auth stands outside the shell — no rail, its own centred choreography.
  route('login', 'routes/login.tsx'),
  route('register', 'routes/register.tsx'),
  route('reset', 'routes/reset.tsx'),

  // Dev proof surfaces from Stages 1–4, kept reachable.
  route('dev/tokens', 'routes/dev.tokens.tsx'),
  route('dev/primitives', 'routes/dev.primitives.tsx'),
  route('dev/motion', 'routes/dev.motion.tsx'),
  route('dev/depth', 'routes/dev.depth.tsx'),

  route('*', 'routes/not-found.tsx'),
] satisfies RouteConfig;
