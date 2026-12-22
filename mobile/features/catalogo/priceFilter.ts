export function parsePriceFilter(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (!/^\d+(?:[,.]\d{1,2})?$/.test(trimmed)) return NaN;
  const [units, cents = ''] = trimmed.replace(',', '.').split('.');
  const amount = Number(units) * 100 + Number(cents.padEnd(2, '0'));
  return Number.isSafeInteger(amount) && amount >= 1 && amount <= 2147483647 ? amount : NaN;
}
