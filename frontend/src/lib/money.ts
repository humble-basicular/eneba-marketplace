// Money is integer cents everywhere (API contract). Formatting happens only here,
// in Eneba's style: euro sign first, comma thousands, dot decimals → "€1,234.56".
// Built by hand instead of Intl so the output is identical in every browser/locale.

export function formatMoney(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(Math.round(cents));
  const euros = Math.floor(abs / 100);
  const rest = String(abs % 100).padStart(2, '0');
  const grouped = String(euros).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}€${grouped}.${rest}`;
}

/** Parses a user-typed euro amount ("12", "12.5", "12,50") into cents; null if empty/invalid. */
export function eurosToCents(input: string): number | null {
  const s = input.trim().replace(',', '.');
  if (s === '' || !/^\d+(\.\d{0,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export function centsToEuros(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}
