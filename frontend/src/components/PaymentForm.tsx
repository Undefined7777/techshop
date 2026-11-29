import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatPrice } from '../utils/format';

interface PaymentFormProps {
  orderId: string;
  amount: number;
  currency: string;
  /** Montant débité par Stripe s'il diffère de la devise d'affichage (TND → EUR) */
  chargeAmount?: number;
  chargeCurrency?: string;
  exchangeRate?: number;
}

/**
 * Formulaire Stripe Elements. Les données de carte ne transitent jamais par
 * notre serveur : Stripe confirme directement le PaymentIntent.
 */
export function PaymentForm({
  orderId,
  amount,
  currency,
  chargeAmount,
  chargeCurrency,
  exchangeRate,
}: PaymentFormProps) {
  const converted =
    chargeAmount !== undefined && chargeCurrency !== undefined && chargeCurrency.toLowerCase() !== currency.toLowerCase();
  const payLabel = `Payer ${formatPrice(amount, currency)}${
    converted ? ` (≈ ${formatPrice(chargeAmount, chargeCurrency)})` : ''
  }`;
  const stripe = useStripe();
  const elements = useElements();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!stripe || !elements) return;

    setSubmitting(true);
    setError(null);

    const result = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/confirmation/${orderId}` },
      // Pas de redirection pour les cartes sans 3-D Secure : on navigue nous-mêmes.
      redirect: 'if_required',
    });

    if (result.error) {
      setError(result.error.message ?? 'Le paiement a échoué');
      setSubmitting(false);
      return;
    }

    navigate(`/confirmation/${orderId}?payment_intent=${result.paymentIntent.id}`, { replace: true });
  }

  return (
    <form onSubmit={handleSubmit} className="payment-form" aria-label="Paiement">
      <PaymentElement options={{ layout: 'tabs' }} />
      {error && (
        <div className="alert alert--error" role="alert">
          {error}
        </div>
      )}
      <button type="submit" className="btn btn--primary btn--block" disabled={!stripe || submitting}>
        {submitting ? 'Paiement en cours…' : payLabel}
      </button>
      {converted && (
        <p className="hint" data-testid="charge-notice">
          Votre carte sera débitée de <strong>{formatPrice(chargeAmount, chargeCurrency)}</strong>
          {exchangeRate ? ` (taux appliqué : 1 ${chargeCurrency.toUpperCase()} = ${exchangeRate.toLocaleString('fr-FR')} DT)` : ''}.
          Notre prestataire de paiement ne traite pas le dinar.
        </p>
      )}
      <p className="hint">
        Mode test : carte <code>4242 4242 4242 4242</code>, date future, CVC quelconque.
      </p>
    </form>
  );
}
