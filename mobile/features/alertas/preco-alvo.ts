const MAX_PRICE_CENTS = 2_147_483_647;

function formatDigits(digits: string): string {
  const padded = digits.replace(/^0+(?=\d)/, '').padStart(3, '0');
  const reais = padded.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${reais},${padded.slice(-2)}`;
}

export function formatTargetPrice(cents: number): string {
  return formatDigits(String(cents));
}

export function maskTargetPrice(text: string): string | undefined {
  if (!/^[0-9.,]*$/.test(text)) return undefined;

  const digits = text.replace(/\D/g, '');
  return /[1-9]/.test(digits) ? formatDigits(digits) : '';
}

export function parseTargetPrice(text: string): number | undefined {
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+),\d{2}$/.test(text)) return undefined;

  const cents = Number(text.replace(/\D/g, ''));
  if (cents >= 1 && cents <= MAX_PRICE_CENTS) return cents;
}