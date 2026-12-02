import { useMutation } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { ordersApi } from '../api/endpoints';
import { displayTitle, type Order, type PaymentInput } from '../api/types';
import { useCart } from '../cart/CartContext';
import type { CartLine } from '../cart/cartReducer';
import { formatMoney } from '../lib/money';
import { formatRemaining } from '../components/Countdown';
import { formatCardNumber, formatCvc, formatExpiry, validateCard } from './cardFormat';
import { clearPendingOrder, isResumable, pendingOrderIdFor, savePendingOrder } from './pendingOrder';
import { Field } from '../components/Field';

/**
 * Two steps:
 * 1. "Place order" → POST /api/orders. The server re-prices the cart and reserves keys for 15 min.
 * 2. Payment form → POST /api/orders/{id}/pay. On success the cart is cleared and we open the order.
 * Each API error code from the contract gets its own human message.
 * An unpaid order for the same cart is resumed (see pendingOrder.ts), so leaving and
 * coming back doesn't create a second order. A 401 is handled globally (api/client.ts).
 */
export function CheckoutPage() {
  const { lines, totalCents, dispatch } = useCart();
  const navigate = useNavigate();
  const [order, setOrder] = useState<Order | null>(null);
  // Only true while we check a remembered order id against the server.
  const [resuming, setResuming] = useState(() => pendingOrderIdFor(lines) !== null);

  useEffect(() => {
    const id = pendingOrderIdFor(lines);
    if (id === null) return;
    let cancelled = false;
    ordersApi
      .get(id)
      .then((r) => {
        if (cancelled) return;
        // Paid, cancelled (e.g. replaced by a newer order) or expired → forget it, place a new one.
        if (isResumable(r.order)) setOrder(r.order);
        else clearPendingOrder();
      })
      .catch(() => clearPendingOrder())
      .finally(() => !cancelled && setResuming(false));
    return () => {
      cancelled = true;
    };
    // Run once on arrival; the cart can't change while on this page.
  }, []);

  const place = useMutation({
    mutationFn: () => ordersApi.create(lines.map((l) => ({ offerId: l.offerId, quantity: l.quantity }))),
    onSuccess: (r) => {
      savePendingOrder(r.order.id, lines);
      setOrder(r.order);
    },
  });

  const startOver = () => {
    clearPendingOrder();
    setOrder(null);
    place.reset();
  };

  if (resuming) return <p className="page-status">Loading your order…</p>;

  if (!order && lines.length === 0) {
    return (
      <div className="container page">
        <h1 className="page-title">Checkout</h1>
        <div className="panel cart__empty">
          <p>Your cart is empty.</p>
          <Link to="/store" className="btn btn--primary">Browse the store</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page">
      <h1 className="page-title">Checkout</h1>
      <ol className="steps" aria-label="Checkout steps">
        <li className={order ? 'is-done' : 'is-current'}>1. Review order</li>
        <li className={order ? 'is-current' : ''}>2. Payment</li>
      </ol>

      <div className="checkout">
        <section className="panel checkout__summary" aria-labelledby="summary-h">
          <h2 id="summary-h">Order summary</h2>
          {order ? <OrderLines order={order} /> : <CartLines lines={lines} errorFields={outOfStockFields(place.error)} />}
          <p className="checkout__total">
            Total <strong>{formatMoney(order ? order.totalCents : totalCents)}</strong>
          </p>
          {order && order.totalCents !== totalCents && (
            <p className="form-note">Prices were re-checked by the server; the total above is what you will pay.</p>
          )}
        </section>

        <section className="panel panel--light checkout__pay">
          {!order ? (
            <>
              <h2>Place your order</h2>
              <p className="muted">We will reserve your keys for 15 minutes while you pay.</p>
              {place.error && <p className="form-error" role="alert">{placeErrorMessage(place.error)}</p>}
              <button className="btn btn--primary btn--block btn--lg" disabled={place.isPending} onClick={() => place.mutate()}>
                {place.isPending ? 'Placing order…' : 'Place order'}
              </button>
            </>
          ) : (
            <PaymentForm
              order={order}
              onPaid={(paid) => {
                clearPendingOrder();
                dispatch({ type: 'clear' });
                navigate(`/orders/${paid.id}`, { replace: true });
              }}
              onExpired={startOver}
            />
          )}
        </section>
      </div>
    </div>
  );
}

function CartLines({ lines, errorFields }: { lines: CartLine[]; errorFields: Record<string, string> }) {
  return (
    <ul className="summary-lines">
      {lines.map((l) => {
        // The API keys out_of_stock fields per offer; accept "12" or "items.12"-style keys.
        const err = Object.entries(errorFields).find(([k]) => k === String(l.offerId) || k.endsWith(`.${l.offerId}`))?.[1];
        return (
          <li key={l.offerId}>
            <span>{l.name} <span className="muted">· {l.sellerName} × {l.quantity}</span></span>
            <span>{formatMoney(l.priceCents * l.quantity)}</span>
            {err && <span className="field-error summary-lines__err">{err}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function OrderLines({ order }: { order: Order }) {
  return (
    <ul className="summary-lines">
      {order.items.map((it) => (
        <li key={it.id}>
          <span>{displayTitle(it.product)} <span className="muted">· {it.seller.name} × {it.quantity}</span></span>
          <span>{formatMoney(it.unitPriceCents * it.quantity)}</span>
        </li>
      ))}
    </ul>
  );
}

const outOfStockFields = (e: unknown) => (e instanceof ApiError && e.code === 'out_of_stock' ? e.fields : {});

function placeErrorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return 'Something went wrong. Please try again.';
  if (e.code === 'out_of_stock') return 'Some items no longer have enough keys. Lower the quantity or pick another seller in your cart.';
  if (e.code === 'validation' || e.status === 422) return Object.values(e.fields)[0] ?? e.message;
  return e.message;
}

const EMPTY: PaymentInput = { cardNumber: '', expiry: '', cvc: '', cardholder: '' };

function PaymentForm({ order, onPaid, onExpired }: { order: Order; onPaid: (o: Order) => void; onExpired: () => void }) {
  const [values, setValues] = useState<PaymentInput>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const pay = useMutation({
    mutationFn: (v: PaymentInput) => ordersApi.pay(order.id, v),
    onSuccess: (r) => onPaid(r.order),
    onError: (e) => {
      if (e instanceof ApiError && e.status === 422) setFieldErrors(e.fields);
    },
  });

  const set = (k: keyof PaymentInput, v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    setFieldErrors((f) => ({ ...f, [k]: '' }));
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const errs = validateCard(values);
    setFieldErrors(errs);
    if (Object.keys(errs).length === 0) pay.mutate(values);
  };

  const err = pay.error instanceof ApiError ? pay.error : null;
  const timeLeft = useTimeLeft(order.reservedUntil);
  // Expired either by the server's answer or by our own clock. Any other 409 means the
  // order can't be paid any more (e.g. replaced by a newer order), so treat it the same.
  const expired = err?.status === 409 || timeLeft === 0;

  return (
    <form onSubmit={submit} noValidate>
      <h2>Payment</h2>
      {timeLeft !== null && timeLeft > 0 && (
        <p className="reservation" aria-live="off">
          Keys reserved for <strong>{formatRemaining(timeLeft)}</strong>
        </p>
      )}
      <p className="form-note">
        Test card <strong>4242 4242 4242 4242</strong> succeeds, <strong>4000 0000 0000 0002</strong> is declined. Any future
        expiry and any CVC.
      </p>
      {(err || expired) && (
        <div className="form-error" role="alert">
          {err?.code === 'card_declined'
            ? 'Your card was declined. Your order is still reserved, try another card.'
            : expired
              ? 'Your reservation expired (15 minutes passed). Place the order again to re-reserve keys.'
              : err?.status === 422
                ? 'Please check the card details below.'
                : err?.message}
          {expired && (
            <button type="button" className="link-accent" onClick={onExpired}> Place the order again</button>
          )}
        </div>
      )}
      {pay.error && !err && <p className="form-error" role="alert">Something went wrong. Please try again.</p>}

      <Field id="cardNumber" label="Card number" error={fieldErrors.cardNumber}>
        <input id="cardNumber" className="input" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456"
          value={values.cardNumber} onChange={(e) => set('cardNumber', formatCardNumber(e.target.value))} aria-invalid={!!fieldErrors.cardNumber} aria-describedby="cardNumber-err" />
      </Field>
      <div className="field-row">
        <Field id="expiry" label="Expiry (MM/YY)" error={fieldErrors.expiry}>
          <input id="expiry" className="input" inputMode="numeric" autoComplete="cc-exp" placeholder="MM/YY"
            value={values.expiry} onChange={(e) => set('expiry', formatExpiry(e.target.value))} aria-invalid={!!fieldErrors.expiry} aria-describedby="expiry-err" />
        </Field>
        <Field id="cvc" label="CVC" error={fieldErrors.cvc}>
          <input id="cvc" className="input" inputMode="numeric" autoComplete="cc-csc" placeholder="123"
            value={values.cvc} onChange={(e) => set('cvc', formatCvc(e.target.value))} aria-invalid={!!fieldErrors.cvc} aria-describedby="cvc-err" />
        </Field>
      </div>
      <Field id="cardholder" label="Cardholder name" error={fieldErrors.cardholder}>
        <input id="cardholder" className="input" autoComplete="cc-name" placeholder="Name on card"
          value={values.cardholder} onChange={(e) => set('cardholder', e.target.value)} aria-invalid={!!fieldErrors.cardholder} aria-describedby="cardholder-err" />
      </Field>
      <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={pay.isPending || expired}>
        {pay.isPending ? 'Paying…' : `Pay ${formatMoney(order.totalCents)}`}
      </button>
    </form>
  );
}

/** Milliseconds until `until` (ticks every second); null when the backend gave no deadline. */
function useTimeLeft(until: string | null | undefined): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [until]);
  if (!until) return null;
  return Math.max(0, new Date(until).getTime() - now);
}
