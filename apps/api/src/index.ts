/**
 * @cartflow/api — application entry point.
 *
 * Stage 0 placeholder: this proves the workspace wiring (it consumes the shared
 * config and contracts packages) and gives `pnpm verify` something real to
 * typecheck, test, and build. The Express 5 server spine is built in Stage 6.
 */
import { CURRENCY } from '@cartflow/config';
import { healthResponseSchema, type HealthResponse } from '@cartflow/contracts';

/** Build the liveness payload, validated against the shared contract. */
export function buildHealth(): HealthResponse {
  return healthResponseSchema.parse({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
}

function main(): void {
  const health = buildHealth();
  // eslint-disable-next-line no-console
  console.log(`CartFlow API — currency ${CURRENCY}, status ${health.status}`);
}

// Run only when executed directly, not when imported by tests.
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
