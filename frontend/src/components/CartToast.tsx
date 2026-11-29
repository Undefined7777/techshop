import { useEffect } from 'react';
import { useCart } from '../context/CartContext';

/** Affiche brièvement les erreurs d'action sur le panier (stock, réseau…). */
export function CartToast() {
  const { error, clearError } = useCart();

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(clearError, 5000);
    return () => window.clearTimeout(timer);
  }, [error, clearError]);

  if (!error) return null;
  return (
    <div className="toast" role="alert">
      <span>{error}</span>
      <button type="button" aria-label="Fermer" onClick={clearError}>
        ×
      </button>
    </div>
  );
}
