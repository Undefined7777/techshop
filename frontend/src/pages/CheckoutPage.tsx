import { Elements } from '@stripe/react-stripe-js';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ErrorMessage, Spinner } from '../components/Feedback';
import { PaymentForm } from '../components/PaymentForm';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { getStripe } from '../lib/stripe';
import { getErrorMessage } from '../services/api';
import { checkoutService } from '../services/orderService';
import type { PaymentIntentResponse, ShippingAddress } from '../types';
import { formatPrice } from '../utils/format';

const COUNTRIES = [
  { code: 'TN', label: 'Tunisie' },
  { code: 'FR', label: 'France' },
  { code: 'BE', label: 'Belgique' },
  { code: 'CH', label: 'Suisse' },
  { code: 'MA', label: 'Maroc' },
  { code: 'DZ', label: 'Algérie' },
  { code: 'CA', label: 'Canada' },
];

export function CheckoutPage() {
  const { cart, loading } = useCart();
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email ?? '');
  const [address, setAddress] = useState<ShippingAddress>({
    fullName: user?.name ?? '',
    line1: '',
    city: '',
    postalCode: '',
    country: 'TN',
  });
  const [intent, setIntent] = useState<PaymentIntentResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stripePromise = getStripe();

  if (loading && cart.items.length === 0) return <Spinner />;
  if (!intent && cart.items.length === 0) return <Navigate to="/cart" replace />;

  const onField = (field: keyof ShippingAddress) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setAddress((prev) => ({ ...prev, [field]: e.target.value }));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      setIntent(await checkoutService.createPaymentIntent({ email, shippingAddress: address }));
    } catch (err) {
      setError(getErrorMessage(err, 'Impossible de préparer le paiement'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="container">
      <h1>Paiement</h1>
      <ol className="steps" aria-label="Étapes">
        <li className={!intent ? 'steps__current' : 'steps__done'}>1. Livraison</li>
        <li className={intent ? 'steps__current' : ''}>2. Paiement</li>
      </ol>

      <div className="cart-layout">
        <div className="panel">
          {!intent ? (
            <form onSubmit={handleSubmit} className="form" aria-label="Adresse de livraison">
              <label>
                E-mail
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <label>
                Nom complet
                <input required minLength={2} value={address.fullName} onChange={onField('fullName')} />
              </label>
              <label>
                Adresse
                <input required minLength={3} value={address.line1} onChange={onField('line1')} />
              </label>
              <div className="form__row">
                <label>
                  Code postal
                  <input required value={address.postalCode} onChange={onField('postalCode')} />
                </label>
                <label>
                  Ville
                  <input required value={address.city} onChange={onField('city')} />
                </label>
              </div>
              <label>
                Pays
                <select value={address.country} onChange={onField('country')}>
                  {COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </label>
              {error && <ErrorMessage message={error} />}
              <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
                {submitting ? 'Préparation…' : 'Continuer vers le paiement'}
              </button>
            </form>
          ) : stripePromise ? (
            <Elements
              stripe={stripePromise}
              options={{
                clientSecret: intent.clientSecret,
                locale: 'fr',
                appearance: {
                  theme: 'night',
                  variables: {
                    colorPrimary: '#ff1f45',
                    colorBackground: '#161a22',
                    colorText: '#f1f2f4',
                    borderRadius: '10px',
                    fontFamily: 'Manrope, system-ui, sans-serif',
                  },
                },
              }}
            >
              <PaymentForm
                orderId={intent.orderId}
                amount={intent.amount}
                currency={intent.currency}
                chargeAmount={intent.chargeAmount}
                chargeCurrency={intent.chargeCurrency}
                exchangeRate={intent.exchangeRate}
              />
              <button type="button" className="btn btn--link" onClick={() => setIntent(null)}>
                ← Modifier l’adresse
              </button>
            </Elements>
          ) : (
            <ErrorMessage message="Paiement indisponible : VITE_STRIPE_PUBLISHABLE_KEY n’est pas configurée." />
          )}
        </div>

        <aside className="summary" aria-label="Votre commande">
          <h2>Votre commande</h2>
          <ul className="summary__items">
            {cart.items.map((item) => (
              <li key={item.product.id}>
                <span>
                  {item.quantity} × {item.product.name}
                </span>
                <span>{formatPrice(item.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <div className="summary__total">
            <span>Total</span>
            <span>{formatPrice(intent?.amount ?? cart.subtotal)}</span>
          </div>
          <Link to="/cart" className="btn btn--link">
            Modifier le panier
          </Link>
        </aside>
      </div>
    </section>
  );
}
