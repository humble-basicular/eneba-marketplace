import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import { ordersApi } from '../api/endpoints';
import { displayTitle } from '../api/types';
import { Cover } from '../components/Cover';
import { ErrorBox } from '../components/ErrorBox';
import { CopyIcon } from '../components/Icons';
import { formatMoney } from '../lib/money';

export function OrderPage() {
  const { id = '' } = useParams();
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['order', id],
    queryFn: () => ordersApi.get(Number(id)),
    retry: (n, e) => !(e instanceof ApiError && (e.status === 403 || e.status === 404)) && n < 2,
  });

  if (isPending) return <p className="page-status">Loading order…</p>;
  if (isError) {
    const missing = error instanceof ApiError && (error.status === 403 || error.status === 404);
    return (
      <div className="container page">
        {missing ? (
          <div className="panel">
            <h1 className="page-title">Order not found</h1>
            <Link to="/orders" className="link-accent">See your orders</Link>
          </div>
        ) : (
          <ErrorBox message="The order could not be loaded." onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  const o = data.order;
  return (
    <div className="container page">
      <p><Link to="/orders" className="link-accent">← My orders</Link></p>
      <h1 className="page-title order__title">
        Order #{o.id} <span className={`status-badge status-badge--${o.status}`}>{o.status}</span>
      </h1>
      {o.status === 'paid' && (
        <p className="form-note">Payment received{o.paymentLast4 ? ` (card •••• ${o.paymentLast4})` : ''}. Your keys are below.</p>
      )}
      {o.status === 'pending' && <p className="form-error">This order is not paid yet. Keys appear after payment.</p>}

      <ul className="order__items">
        {o.items.map((it) => (
          <li key={it.id} className="panel order-item">
            <Link to={`/product/${it.product.slug}`} className="order-item__cover" tabIndex={-1} aria-hidden="true">
              <Cover product={it.product} />
            </Link>
            <div className="order-item__body">
              <Link to={`/product/${it.product.slug}`} className="order-item__name">{displayTitle(it.product)}</Link>
              <p className="muted">
                {it.seller.name} · {it.quantity} × {formatMoney(it.unitPriceCents)}
              </p>
              {it.keys.length > 0 && (
                <ul className="keys" aria-label="Your keys">
                  {it.keys.map((k) => <KeyRow key={k} value={k} />)}
                </ul>
              )}
            </div>
            <p className="order-item__total">{formatMoney(it.unitPriceCents * it.quantity)}</p>
          </li>
        ))}
      </ul>

      <dl className="order__meta panel">
        <div><dt>Total</dt><dd>{formatMoney(o.totalCents)}</dd></div>
        <div><dt>Created</dt><dd>{new Date(o.createdAt).toLocaleString('en-GB')}</dd></div>
        {o.paidAt && <div><dt>Paid</dt><dd>{new Date(o.paidAt).toLocaleString('en-GB')}</dd></div>}
      </dl>
    </div>
  );
}

function KeyRow({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked (http, permissions); the key is still selectable text.
    }
  };
  return (
    <li className="key">
      <code>{value}</code>
      <button className="btn btn--outline" onClick={() => void copy()} aria-label={`Copy key ${value}`}>
        <CopyIcon width={16} height={16} /> {copied ? 'Copied' : 'Copy'}
      </button>
      <span className="sr-only" aria-live="polite">{copied ? 'Key copied' : ''}</span>
    </li>
  );
}
