import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { cartCount, cartReducer, cartTotalCents, loadCart, type CartAction, type CartLine } from './cartReducer';

const STORAGE_KEY = 'cart.v1';

type CartValue = { lines: CartLine[]; count: number; totalCents: number; dispatch: (a: CartAction) => void };
const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, dispatch] = useReducer(cartReducer, undefined, () => loadCart(localStorage.getItem(STORAGE_KEY)));

  // Persist on every change so a reload or new tab keeps the cart.
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  const value = useMemo(
    () => ({ lines, count: cartCount(lines), totalCents: cartTotalCents(lines), dispatch }),
    [lines],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
