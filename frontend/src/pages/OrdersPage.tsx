import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorMessage, Spinner } from '../components/Feedback';
import { getErrorMessage } from '../services/api';
import { orderService } from '../services/orderService';
import type { Order } from '../types';
import { ORDER_STATUS_LABELS, formatDate, formatPrice } from '../utils/format';

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setOrders(await orderService.mine());
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) return <section className="container"><ErrorMessage message={error} onRetry={load} /></section>;
  if (!orders) return <Spinner />;

  return (
    <section className="container">
      <h1>Mes commandes</h1>
      {orders.length === 0 ? (
        <EmptyState title="Aucune commande pour l’instant">
          <Link to="/" className="btn btn--primary">
            Voir le catalogue
          </Link>
        </EmptyState>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Référence</th>
              <th>Date</th>
              <th>Articles</th>
              <th>Total</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order.id}>
                <td className="mono">
                  <Link to={`/confirmation/${order.id}`}>#{order.id.slice(-8).toUpperCase()}</Link>
                </td>
                <td>{formatDate(order.createdAt)}</td>
                <td>{order.items.reduce((n, i) => n + i.quantity, 0)}</td>
                <td>{formatPrice(order.totalAmount, order.currency)}</td>
                <td>
                  <span className={`status status--${order.status}`}>{ORDER_STATUS_LABELS[order.status]}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
