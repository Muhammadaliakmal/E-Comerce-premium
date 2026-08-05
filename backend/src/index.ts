/**
 * @cartflow/api — application entry point.
 *
 * Parsing `./config/env.js` (transitively, via `server.ts`) validates the
 * environment before anything else; an invalid config throws here and the process
 * exits without ever binding a port (Article IX).
 */
import { startServer } from './server.js';
import { logger } from './lib/logger.js';

startServer().catch((err) => {
  logger.error({ err }, 'failed to start api');
  process.exit(1);
});
