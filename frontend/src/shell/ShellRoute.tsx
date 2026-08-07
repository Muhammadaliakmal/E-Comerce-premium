/**
 * ShellRoute — the layout route wrapping the four commerce screens + account in the AppShell.
 * Route changes crossfade through `<AnimatePresence mode="wait">` keyed on the pathname
 * (docs/MOTION.md); the outgoing view is captured via `useOutlet` so it keeps rendering its
 * own content while it fades out, rather than snapping to the incoming route. Each view then
 * runs its own entry cascade inside the crossfade.
 */
import { AnimatePresence, motion } from 'motion/react';
import { useLocation, useOutlet } from 'react-router';
import { duration, ease } from '../motion/tokens.ts';
import { AppShell } from './AppShell.tsx';

export default function ShellRoute(): React.JSX.Element {
  const location = useLocation();
  const outlet = useOutlet();

  return (
    <AppShell>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: duration.ui, ease }}
        >
          {outlet}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}
