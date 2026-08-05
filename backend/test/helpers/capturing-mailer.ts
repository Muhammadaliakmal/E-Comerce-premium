/**
 * A mailer that records the tokens it is asked to send, so tests can exercise the
 * verification and reset flows end to end without a real mail transport.
 */
import type { AuthMailer } from '../../src/modules/auth/mailer.js';

export interface CapturingMailer extends AuthMailer {
  verifications: Array<{ email: string; token: string }>;
  resets: Array<{ email: string; token: string }>;
  lastVerification(): string | undefined;
  lastReset(): string | undefined;
}

export function createCapturingMailer(): CapturingMailer {
  const verifications: CapturingMailer['verifications'] = [];
  const resets: CapturingMailer['resets'] = [];
  return {
    verifications,
    resets,
    async sendVerificationEmail(to, token) {
      verifications.push({ email: to.email, token });
    },
    async sendPasswordReset(to, token) {
      resets.push({ email: to.email, token });
    },
    lastVerification() {
      return verifications.at(-1)?.token;
    },
    lastReset() {
      return resets.at(-1)?.token;
    },
  };
}
