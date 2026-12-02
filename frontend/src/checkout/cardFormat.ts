// Input helpers for the payment form. They only shape what the user types;
// the server does the real validation (Luhn, expiry) and we show its messages.

/** "4242424242424242" → "4242 4242 4242 4242" (max 19 digits). */
export function formatCardNumber(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 19);
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** "1229" → "12/29"; typing "1" stays "1", "12" becomes "12/" is avoided so backspace works. */
export function formatExpiry(input: string): string {
  const digits = input.replace(/\D/g, '').slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

export function formatCvc(input: string): string {
  return input.replace(/\D/g, '').slice(0, 4);
}

/** Quick client-side check so obvious mistakes don't need a round-trip. */
export function validateCard(v: { cardNumber: string; expiry: string; cvc: string; cardholder: string }) {
  const errors: Record<string, string> = {};
  const digits = v.cardNumber.replace(/\s/g, '');
  if (digits.length < 12) errors.cardNumber = 'Enter the full card number.';
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(v.expiry)) errors.expiry = 'Use MM/YY.';
  if (!/^\d{3,4}$/.test(v.cvc)) errors.cvc = '3 or 4 digits.';
  if (v.cardholder.trim().length < 2) errors.cardholder = 'Enter the name on the card.';
  return errors;
}
