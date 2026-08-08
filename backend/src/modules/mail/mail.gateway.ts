/**
 * Mail gateway — a port, not an implementation (Article II: React Email + Resend). The mail queue
 * renders a template and hands the result to this port; production sends via Resend, tests and
 * unconfigured environments use the no-op so nothing is sent and no address is logged (Article IX).
 */
import { Resend } from 'resend';
import type { MailConfig } from '../../config/env.js';

export interface OutgoingMail {
  to: string;
  subject: string;
  html: string;
}

export interface MailGateway {
  send(mail: OutgoingMail): Promise<void>;
}

/** The real gateway, backed by Resend. */
export function createResendGateway(config: MailConfig): MailGateway {
  const resend = new Resend(config.apiKey);
  return {
    async send({ to, subject, html }): Promise<void> {
      const { error } = await resend.emails.send({ from: config.from, to, subject, html });
      if (error) throw new Error(`Resend rejected the message: ${error.message}`);
    },
  };
}

/** The safe default: delivers nothing, logs nothing. */
export const noopMailGateway: MailGateway = {
  async send(): Promise<void> {},
};
