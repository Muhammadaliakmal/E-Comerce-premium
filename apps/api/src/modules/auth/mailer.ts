/**
 * Outbound auth mail — a port, not an implementation.
 *
 * Stage 7 generates verification and reset tokens and hands them to this port. Actual
 * delivery (React Email + Resend, queued on BullMQ) is Stage 10; until then the
 * default is a no-op so no token is ever logged (Article IX). Tests inject a capturing
 * implementation to read the token they need to exercise the flow.
 */
export interface MailRecipient {
  email: string;
  name: string;
}

export interface AuthMailer {
  sendVerificationEmail(to: MailRecipient, token: string): Promise<void>;
  sendPasswordReset(to: MailRecipient, token: string): Promise<void>;
}

/** The safe default: delivers nothing, logs nothing. */
export const noopMailer: AuthMailer = {
  async sendVerificationEmail() {},
  async sendPasswordReset() {},
};
