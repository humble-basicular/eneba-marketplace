import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ordersApi } from '../api/endpoints';
import { ErrorBox } from '../components/ErrorBox';
import { formatMoney } from '../lib/money';

export function OrdersPage() {
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ['orders'], queryFn: ordersApi.list });

  return (
    <div className="container page">
      <h1 className="page-title">My orders</h1>
      {isPending ? (
        <p className="page-status">Loading…</p>
      ) : isError ? (
        <ErrorBox message="Orders could not be loaded." onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <div className="panel cart__empty">
          <p>No orders yet.</p>
          <Link to="/store" className="btn btn--primary">Browse the store</Link>
        </div>
      ) : (
        <table className="orders-table panel">
          <thead>
            <tr><th scope="col">Order</th><th scope="col">Date</th><th scope="col">Items</th><th scope="col">Status</th><th scope="col">Total</th></tr>
          </thead>
          <tbody>
            {data.items.map((o) => (
              <tr key={o.id}>
                <td><Link className="link-accent" to={`/orders/${o.id}`}>#{o.id}</Link></td>
                <td>{new Date(o.createdAt).toLocaleDateString('en-GB')}</td>
                <td>{o.itemsCount}</td>
                <td><span className={`status-badge status-badge--${o.status}`}>{o.status}</span></td>
                <td>{formatMoney(o.totalCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
