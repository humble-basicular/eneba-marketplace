import { describe, expect, it } from 'vitest';
import { cartCount, cartReducer, cartTotalCents, loadCart, type CartLine } from './cartReducer';

const line = { offerId: 1, productSlug: 'elden-ring', name: 'Elden Ring', coverUrl: null, sellerName: 'KeyShop', priceCents: 2999 };

describe('cartReducer', () => {
  it('adds a new line with quantity 1', () => {
    const s = cartReducer([], { type: 'add', line });
    expect(s).toEqual([{ ...line, quantity: 1 }]);
  });

  it('merges the same offer instead of duplicating it', () => {
    let s = cartReducer([], { type: 'add', line });
    s = cartReducer(s, { type: 'add', line, quantity: 2 });
    expect(s).toHaveLength(1);
    expect(s[0]!.quantity).toBe(3);
  });

  it('clamps quantity to 1..10', () => {
    let s: CartLine[] = cartReducer([], { type: 'add', line });
    s = cartReducer(s, { type: 'setQty', offerId: 1, quantity: 99 });
    expect(s[0]!.quantity).toBe(10);
    s = cartReducer(s, { type: 'setQty', offerId: 1, quantity: 0 });
    expect(s[0]!.quantity).toBe(1);
    s = cartReducer(s, { type: 'add', line, quantity: 20 });
    expect(s[0]!.quantity).toBe(10);
  });

  it('removes and clears', () => {
    let s = cartReducer([], { type: 'add', line });
    s = cartReducer(s, { type: 'add', line: { ...line, offerId: 2 } });
    s = cartReducer(s, { type: 'remove', offerId: 1 });
    expect(s.map((l) => l.offerId)).toEqual([2]);
    expect(cartReducer(s, { type: 'clear' })).toEqual([]);
  });

  it('computes count and total', () => {
    let s = cartReducer([], { type: 'add', line, quantity: 2 });
    s = cartReducer(s, { type: 'add', line: { ...line, offerId: 2, priceCents: 100 } });
    expect(cartCount(s)).toBe(3);
    expect(cartTotalCents(s)).toBe(2 * 2999 + 100);
  });
});

describe('loadCart', () => {
  it('survives garbage in localStorage', () => {
    expect(loadCart(null)).toEqual([]);
    expect(loadCart('not json')).toEqual([]);
    expect(loadCart('{"a":1}')).toEqual([]);
    expect(loadCart(JSON.stringify([{ ...line, quantity: 3 }, { bad: true }]))).toHaveLength(1);
  });
});
