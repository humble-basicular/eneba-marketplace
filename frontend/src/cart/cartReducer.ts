// Pure cart logic, kept separate from React so it is easy to unit-test.
// The cart lives in the browser (guests can fill it); the server re-prices at checkout.

export type CartLine = {
  offerId: number;
  productSlug: string;
  name: string;
  coverUrl: string | null;
  sellerName: string;
  priceCents: number;
  quantity: number;
};

export const MIN_QTY = 1;
export const MAX_QTY = 10; // API limit per order line

export type CartAction =
  | { type: 'add'; line: Omit<CartLine, 'quantity'>; quantity?: number }
  | { type: 'setQty'; offerId: number; quantity: number }
  | { type: 'remove'; offerId: number }
  | { type: 'clear' };

const clampQty = (q: number) => Math.min(MAX_QTY, Math.max(MIN_QTY, Math.floor(q)));

export function cartReducer(state: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case 'add': {
      const qty = action.quantity ?? 1;
      const existing = state.find((l) => l.offerId === action.line.offerId);
      if (existing) {
        // Same offer again → bump quantity (capped) instead of a duplicate line.
        return state.map((l) => (l === existing ? { ...l, quantity: clampQty(l.quantity + qty) } : l));
      }
      return [...state, { ...action.line, quantity: clampQty(qty) }];
    }
    case 'setQty':
      return state.map((l) => (l.offerId === action.offerId ? { ...l, quantity: clampQty(action.quantity) } : l));
    case 'remove':
      return state.filter((l) => l.offerId !== action.offerId);
    case 'clear':
      return [];
  }
}

export const cartCount = (lines: CartLine[]) => lines.reduce((n, l) => n + l.quantity, 0);
export const cartTotalCents = (lines: CartLine[]) => lines.reduce((n, l) => n + l.priceCents * l.quantity, 0);

/** Reads the saved cart, dropping anything malformed (old versions, manual edits). */
export function loadCart(raw: string | null): CartLine[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter(
      (l): l is CartLine =>
        typeof l === 'object' && l !== null &&
        typeof l.offerId === 'number' && typeof l.priceCents === 'number' &&
        typeof l.quantity === 'number' && typeof l.name === 'string',
    ).map((l) => ({ ...l, quantity: clampQty(l.quantity) }));
  } catch {
    return [];
  }
}
