import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Cover } from '../components/Cover';
import { TrashIcon } from '../components/Icons';
import { formatMoney } from '../lib/money';
import { useCart } from './CartContext';
import { MAX_QTY, MIN_QTY } from './cartReducer';

/** Mirrors OrderService::MAX_KEYS_PER_ORDER on the backend. */
const MAX_KEYS_PER_ORDER = 10;

export function CartPage() {
  const { lines, count, totalCents, dispatch } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();

  const proceed = () => {
    // Guests can fill the cart; paying needs an account, so send them to log in and come back.
    navigate(user ? '/checkout' : `/login?next=${encodeURIComponent('/checkout')}`);
  };

  if (lines.length === 0) {
    return (
      <div className="container page">
        <h1 className="page-title">Your cart</h1>
        <div className="panel cart__empty">
          <p>Your cart is empty.</p>
          <Link to="/store" className="btn btn--primary">Browse the store</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1 className="page-title">Your cart ({count})</h1>
      <div className="cart">
        <ul className="cart__lines">
          {lines.map((l) => (
            <li key={l.offerId} className="cart-line">
              <Link to={`/product/${l.productSlug}`} className="cart-line__cover" tabIndex={-1} aria-hidden="true">
                <Cover product={{ name: l.name, slug: l.productSlug, coverUrl: l.coverUrl }} />
              </Link>
              <div className="cart-line__info">
                <Link to={`/product/${l.productSlug}`} className="cart-line__name">{l.name}</Link>
                <p className="muted">Seller: {l.sellerName}</p>
                <p className="muted">{formatMoney(l.priceCents)} each</p>
              </div>
              <div className="qty" role="group" aria-label={`Quantity of ${l.name}`}>
                <button className="qty__btn" aria-label="Decrease quantity" disabled={l.quantity <= MIN_QTY}
                  onClick={() => dispatch({ type: 'setQty', offerId: l.offerId, quantity: l.quantity - 1 })}>−</button>
                <label className="sr-only" htmlFor={`qty-${l.offerId}`}>Quantity</label>
                <select id={`qty-${l.offerId}`} className="qty__select" value={l.quantity}
                  onChange={(e) => dispatch({ type: 'setQty', offerId: l.offerId, quantity: Number(e.target.value) })}>
                  {Array.from({ length: MAX_QTY }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <button className="qty__btn" aria-label="Increase quantity" disabled={l.quantity >= MAX_QTY}
                  onClick={() => dispatch({ type: 'setQty', offerId: l.offerId, quantity: l.quantity + 1 })}>+</button>
              </div>
              <p className="cart-line__total">{formatMoney(l.priceCents * l.quantity)}</p>
              <button className="icon-btn cart-line__remove" aria-label={`Remove ${l.name}`} onClick={() => dispatch({ type: 'remove', offerId: l.offerId })}>
                <TrashIcon />
              </button>
            </li>
          ))}
        </ul>
        <aside className="cart__summary panel--light panel">
          <h2>Summary</h2>
          <dl>
            <div><dt>Items</dt><dd>{count}</dd></div>
            <div className="cart__total"><dt>Total</dt><dd>{formatMoney(totalCents)}</dd></div>
          </dl>
          <p className="muted cart__hint">Prices are re-checked when you place the order.</p>
          {/* The server caps one order at MAX_KEYS_PER_ORDER keys; say so here instead of failing at checkout. */}
          {count > MAX_KEYS_PER_ORDER && (
            <p className="form-error" role="alert">One order can hold at most {MAX_KEYS_PER_ORDER} keys. Remove {count - MAX_KEYS_PER_ORDER} to continue.</p>
          )}
          <button className="btn btn--primary btn--block btn--lg" onClick={proceed} disabled={count > MAX_KEYS_PER_ORDER}>Proceed to checkout</button>
          <Link to="/store" className="btn btn--outline btn--block">Continue shopping</Link>
        </aside>
      </div>
    </div>
  );
}
