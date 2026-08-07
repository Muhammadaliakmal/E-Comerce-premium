/**
 * Money formatting — the ONLY place a minor-unit integer becomes a display string
 * (Article VIII: money is an integer in minor units plus an ISO currency; all arithmetic is
 * server-side; format only at the view with `Intl.NumberFormat`). Never used for arithmetic.
 * Formatters are cached per currency because constructing them is comparatively expensive.
 */
const formatters = new Map<string, Intl.NumberFormat>();

function formatterFor(currency: string): Intl.NumberFormat {
  let formatter = formatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency });
    formatters.set(currency, formatter);
  }
  return formatter;
}

/** Format an integer amount of minor units (e.g. cents) in its currency, e.g. 4999 → "$49.99". */
export function formatMoney(minor: number, currency: string): string {
  return formatterFor(currency).format(minor / 100);
}
