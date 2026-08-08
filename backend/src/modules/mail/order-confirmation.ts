/**
 * Order-confirmation email — React Email (Article II), authored with `React.createElement` rather
 * than JSX so the module parses under Node's `--experimental-strip-types` dev/seed runners, which
 * strip types but do not transform JSX. Money is formatted here, at the view layer, with
 * `Intl.NumberFormat` (Article VIII); every figure is a snapshot from the placed order.
 *
 * The copy follows the working agreement (Article XIV.9): plain, active, sentence case — "Place
 * order" produced this "Order placed" confirmation.
 */
import { createElement as h, type ReactElement } from 'react';
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Row,
  Column,
  Section,
  Text,
} from '@react-email/components';
import { render } from '@react-email/render';
import type { Order } from '@cartflow/contracts';

function money(minor: number, currency: string): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(minor / 100);
}

const ink = '#111111';
const muted = '#555555';
const line = '#e0e0e0';

function OrderConfirmationEmail(order: Order): ReactElement {
  const { summary } = order;
  return h(
    Html,
    { lang: 'en' },
    h(Head, null),
    h(Preview, null, `Order ${order.number} placed`),
    h(
      Body,
      { style: { backgroundColor: '#ffffff', color: ink, fontFamily: 'Arial, sans-serif' } },
      h(
        Container,
        { style: { maxWidth: '560px', margin: '0 auto', padding: '32px 24px' } },
        h(
          Text,
          { style: { fontSize: '12px', letterSpacing: '0.08em', color: muted, margin: 0 } },
          'CARTFLOW',
        ),
        h(
          Heading,
          { style: { fontSize: '24px', margin: '8px 0 4px', color: ink } },
          'Order placed',
        ),
        h(
          Text,
          { style: { fontSize: '14px', color: muted, margin: '0 0 24px' } },
          `Thanks — we’ve got your order. Reference ${order.number}.`,
        ),
        h(Hr, { style: { borderColor: line, borderWidth: '2px', margin: '0 0 16px' } }),
        h(
          Section,
          null,
          ...order.lines.map((orderLine) =>
            h(Row, {
              key: orderLine.variantId,
              style: { marginBottom: '12px' },
              children: [
                h(
                  Column,
                  { key: 'meta' },
                  h(Text, { style: { fontSize: '14px', margin: 0, color: ink } }, orderLine.name),
                  h(
                    Text,
                    { style: { fontSize: '12px', margin: 0, color: muted } },
                    `${orderLine.finish}${orderLine.size ? ` · ${orderLine.size}` : ''} · Qty ${orderLine.quantity}`,
                  ),
                ),
                h(
                  Column,
                  { key: 'total', style: { textAlign: 'right', width: '96px' } },
                  h(
                    Text,
                    { style: { fontSize: '14px', margin: 0, color: ink } },
                    money(orderLine.lineTotalMinor, summary.currency),
                  ),
                ),
              ],
            }),
          ),
        ),
        h(Hr, { style: { borderColor: line, borderWidth: '1px', margin: '16px 0' } }),
        summaryRow('Subtotal', money(summary.subtotalMinor, summary.currency)),
        summaryRow(
          'Shipping',
          summary.shippingMinor === 0 ? 'Free' : money(summary.shippingMinor, summary.currency),
        ),
        summary.taxMinor > 0 ? summaryRow('Tax', money(summary.taxMinor, summary.currency)) : null,
        h(Hr, { style: { borderColor: line, borderWidth: '2px', margin: '8px 0' } }),
        h(
          Row,
          null,
          h(Column, null, h(Text, { style: { fontSize: '16px', margin: 0, color: ink } }, 'Total')),
          h(
            Column,
            { style: { textAlign: 'right' } },
            h(
              Text,
              { style: { fontSize: '16px', margin: 0, color: ink, fontWeight: 700 } },
              money(summary.totalMinor, summary.currency),
            ),
          ),
        ),
        h(Hr, { style: { borderColor: line, borderWidth: '1px', margin: '24px 0 16px' } }),
        h(
          Text,
          { style: { fontSize: '12px', color: muted, margin: 0 } },
          `Shipping to ${order.shippingAddress.name}, ${order.shippingAddress.line1}, ${order.shippingAddress.city}. Delivery: ${order.delivery.label}, ${order.delivery.estimate}.`,
        ),
      ),
    ),
  );
}

function summaryRow(label: string, value: string): ReactElement {
  return h(Row, {
    key: label,
    style: { marginBottom: '4px' },
    children: [
      h(
        Column,
        { key: 'label' },
        h(Text, { style: { fontSize: '14px', margin: 0, color: muted } }, label),
      ),
      h(
        Column,
        { key: 'value', style: { textAlign: 'right' } },
        h(Text, { style: { fontSize: '14px', margin: 0, color: ink } }, value),
      ),
    ],
  });
}

export interface RenderedMail {
  subject: string;
  html: string;
}

/** Render the confirmation email for a placed order. */
export async function renderOrderConfirmation(order: Order): Promise<RenderedMail> {
  const html = await render(OrderConfirmationEmail(order), { pretty: false });
  return { subject: `Order ${order.number} placed`, html };
}
