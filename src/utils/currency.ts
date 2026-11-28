/**
 * Monetary utilities using integer minor units (kobo: 100 kobo = 1 Naira)
 * to eliminate IEEE-754 floating-point drift across invoices and profit sums.
 */

export function nairaToKobo(value: number | string): number {
  const num = typeof value === 'string' ? Number(value.replace(/,/g, '').trim()) : value;
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

export function koboToNaira(kobo: number): number {
  return kobo / 100;
}

export function formatNaira(kobo: number, withDecimals = false): string {
  const naira = kobo / 100;
  const hasCents = Math.abs(kobo % 100) !== 0;
  const fractionDigits = withDecimals || hasCents ? 2 : 0;
  const formatted = new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Math.abs(naira));
  return `${kobo < 0 ? '-' : ''}₦${formatted}`;
}

export function formatPdfNaira(kobo: number): string {
  const naira = kobo / 100;
  const hasCents = Math.abs(kobo % 100) !== 0;
  const fractionDigits = hasCents ? 2 : 0;
  const formatted = new Intl.NumberFormat('en-NG', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(Math.abs(naira));
  return `${kobo < 0 ? '-' : ''}NGN ${formatted}`;
}
