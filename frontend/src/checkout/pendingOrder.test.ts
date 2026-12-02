import { describe, expect, it } from 'vitest';
import type { Order } from '../api/types';
import type { CartLine } from '../cart/cartReducer';
import { cartSignature, clearPendingOrder, isResumable, pendingOrderIdFor, savePendingOrder } from './pendingOrder';

const line = (offerId: number, quantity: number): CartLine => ({
  offerId, quantity, productSlug: 's', name: 'n', coverUrl: null, sellerName: 'x', priceCents: 100,
});

const order = (patch: Partial<Order>): Order => ({
  id: 1, status: 'pending', totalCents: 100, createdAt: '', paidAt: null, paymentLast4: null, items: [], ...patch,
});

describe('pending order memory', () => {
  it('signature ignores line order but not quantity', () => {
    expect(cartSignature([line(1, 1), line(2, 3)])).toBe(cartSignature([line(2, 3), line(1, 1)]));
    expect(cartSignature([line(1, 1)])).not.toBe(cartSignature([line(1, 2)]));
  });

  it('returns the saved id only for the same cart', () => {
    savePendingOrder(42, [line(1, 1), line(2, 2)]);
    expect(pendingOrderIdFor([line(2, 2), line(1, 1)])).toBe(42);
    expect(pendingOrderIdFor([line(1, 1)])).toBeNull();
    clearPendingOrder();
    expect(pendingOrderIdFor([line(1, 1), line(2, 2)])).toBeNull();
  });

  it('survives garbage in storage', () => {
    localStorage.setItem('checkout.pending', '{oops');
    expect(pendingOrderIdFor([line(1, 1)])).toBeNull();
  });

  it('only resumes pending, unexpired orders', () => {
    const now = Date.parse('2026-12-02T10:00:00Z');
    expect(isResumable(order({ reservedUntil: '2026-12-02T10:05:00Z' }), now)).toBe(true);
    expect(isResumable(order({ reservedUntil: '2026-12-02T09:59:00Z' }), now)).toBe(false);
    expect(isResumable(order({ reservedUntil: undefined }), now)).toBe(true);
    expect(isResumable(order({ status: 'cancelled' }), now)).toBe(false);
    expect(isResumable(order({ status: 'paid' }), now)).toBe(false);
  });
});
