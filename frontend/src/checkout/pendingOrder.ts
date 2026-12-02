// Remembers the unpaid order created at checkout, so coming back to /checkout
// (reload, new visit) resumes paying for it instead of creating another order.
// It is tied to the exact cart contents: if the cart changed, the saved order
// no longer matches and a fresh one is placed (the backend then cancels the old one).

import type { Order } from '../api/types';
import type { CartLine } from '../cart/cartReducer';

const KEY = 'checkout.pending';

type Saved = { orderId: number; cart: string };

/** Order-independent fingerprint of the cart: "offerId×qty" pairs, sorted. */
export function cartSignature(lines: Pick<CartLine, 'offerId' | 'quantity'>[]): string {
  return lines.map((l) => `${l.offerId}x${l.quantity}`).sort().join(',');
}

export function savePendingOrder(orderId: number, lines: CartLine[]): void {
  localStorage.setItem(KEY, JSON.stringify({ orderId, cart: cartSignature(lines) } satisfies Saved));
}

export function clearPendingOrder(): void {
  localStorage.removeItem(KEY);
}

/** The saved order id, only if it was made for exactly this cart. */
export function pendingOrderIdFor(lines: CartLine[]): number | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (saved && typeof saved.orderId === 'number' && saved.cart === cartSignature(lines)) return saved.orderId;
  } catch {
    // corrupted value → treat as nothing saved
  }
  return null;
}

/** Still payable: pending and (if the backend tells us) reservation not over yet. */
export function isResumable(order: Order, now = Date.now()): boolean {
  if (order.status !== 'pending') return false;
  return !order.reservedUntil || new Date(order.reservedUntil).getTime() > now;
}
