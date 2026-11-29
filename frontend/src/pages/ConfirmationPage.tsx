import { useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ErrorMessage, Spinner } from '../components/Feedback';
import { useCart } from '../context/CartContext';
import { getErrorMessage } from '../services/api';
import { orderService } from '../services/orderService';
import type { Order } from '../types';
import { ORDER_STATUS_LABELS, formatPrice } from '../utils/format';

export const POLL_INTERVAL_MS = 2000;
export const MAX_POLLS = 10;

/**
 * Le webhook Stripe peut arriver quelques secondes après la redirection :
 * tant que la commande est "pending", on interroge l'API à intervalle régulier.
 */
export function ConfirmationPage() {
  const { orderId = '' } = useParams();
  const [params] = useSearchParams();
  const paymentIntent = params.get('payment_intent');
  const { refresh } = useCart();

  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const refreshed = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let attempts = 0;

    async function poll() {
      attempts += 1;
      try {
        const current = await orderService.get(orderId, paymentIntent);
        if (cancelled) return;
        setOrder(current);
        if (current.status === 'pending') {
          if (attempts < MAX_POLLS) timer = window.setTimeout(poll, POLL_INTERVAL_MS);
          else setGaveUp(true);
        }
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err, 'Commande introuvable'));
      }
    }

    void poll();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [orderId, paymentIntent]);

  // Le panier a été vidé côté serveur : on resynchronise l'affichage.
  useEffect(() => {
    if (order?.status === 'paid' && !refreshed.current) {
      refreshed.current = true;
      void refresh();
    }
  }, [order?.status, refresh]);

  if (error) {
    return (
      <section className="container">
        <ErrorMessage message={error} />
        <Link to="/">← Retour au catalogue</Link>
      </section>
    );
  }
  if (!order) return <Spinner label="Récupération de votre commande…" />;

  const reference = order.id.slice(-8).toUpperCase();

  return (
    <section className="container confirmation">
      {order.status === 'paid' && (
        <div className="confirmation__hero confirmation__hero--ok">
          <span className="confirmation__icon" aria-hidden="true">✓</span>
          <h1>Merci, commande confirmée !</h1>
          <p>
            Un reçu a été envoyé à <strong>{order.email}</strong>.
          </p>
        </div>
      )}
      {order.status === 'pending' && (
        <div className="confirmation__hero">
          {!gaveUp && <Spinner label="Confirmation du paiement en cours…" />}
          <h1>Paiement en cours de validation</h1>
          <p>
            {gaveUp
              ? 'La confirmation prend plus de temps que prévu. Rechargez la page dans quelques instants.'
              : 'Cela ne prend généralement que quelques secondes.'}
          </p>
        </div>
      )}
      {(order.status === 'failed' || order.status === 'canceled') && (
        <div className="confirmation__hero confirmation__hero--ko">
          <h1>{ORDER_STATUS_LABELS[order.status]}</h1>
          <p>Aucun montant n’a été débité. Vous pouvez réessayer depuis votre panier.</p>
          <Link to="/cart" className="btn btn--primary">
            Retour au panier
          </Link>
        </div>
      )}

      <div className="panel">
        <div className="order-head">
          <div>
            <p className="eyebrow">Commande</p>
            <p className="mono">#{reference}</p>
          </div>
          <span className={`status status--${order.status}`} data-testid="order-status">
            {ORDER_STATUS_LABELS[order.status]}
          </span>
        </div>
        <ul className="summary__items">
          {order.items.map((item) => (
            <li key={item.product}>
              <span>
                {item.quantity} × {item.name}
              </span>
              <span>{formatPrice(item.unitPrice * item.quantity, order.currency)}</span>
            </li>
          ))}
        </ul>
        <div className="summary__total">
          <span>Total</span>
          <span>{formatPrice(order.totalAmount, order.currency)}</span>
        </div>
        {order.chargeAmount !== undefined &&
          order.chargeCurrency &&
          order.chargeCurrency.toLowerCase() !== order.currency.toLowerCase() && (
            <p className="muted" data-testid="charged-amount">
              Montant débité sur la carte : {formatPrice(order.chargeAmount, order.chargeCurrency)}
            </p>
          )}
        <p className="muted">
          Livraison : {order.shippingAddress.fullName}, {order.shippingAddress.line1},{' '}
          {order.shippingAddress.postalCode} {order.shippingAddress.city} ({order.shippingAddress.country})
        </p>
      </div>

      <Link to="/" className="btn btn--ghost">
        Continuer mes achats
      </Link>
    </section>
  );
}
