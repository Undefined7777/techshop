import { Link } from 'react-router-dom';
import { EmptyState, Spinner } from '../components/Feedback';
import { ProductImage } from '../components/ProductImage';
import { QuantityStepper } from '../components/QuantityStepper';
import { useCart } from '../context/CartContext';
import type { CartItem } from '../types';
import { formatPrice } from '../utils/format';

function CartLine({ item }: { item: CartItem }) {
  const { updateQuantity, removeItem, pending } = useCart();
  const busy = pending.has(item.product.id);
  const overStock = item.quantity > item.product.stock;

  return (
    <li className={`cart-line ${busy ? 'cart-line--busy' : ''}`} aria-label={item.product.name}>
      <ProductImage src={item.product.image} alt={item.product.name} className="cart-line__img" />
      <div className="cart-line__info">
        <Link to={`/products/${item.product.id}`} className="cart-line__name">
          {item.product.name}
        </Link>
        <span className="muted">{formatPrice(item.product.price)} l’unité</span>
        {overStock && (
          <span className="badge badge--out">Seulement {item.product.stock} en stock</span>
        )}
      </div>
      <QuantityStepper
        label={`Quantité de ${item.product.name}`}
        value={item.quantity}
        max={Math.min(item.product.stock, 20)}
        disabled={busy}
        onChange={(q) => void updateQuantity(item.product.id, q)}
      />
      <span className="cart-line__total">{formatPrice(item.lineTotal)}</span>
      <button
        type="button"
        className="btn btn--link"
        disabled={busy}
        onClick={() => void removeItem(item.product.id)}
        aria-label={`Retirer ${item.product.name}`}
      >
        Retirer
      </button>
    </li>
  );
}

export function CartPage() {
  const { cart, loading } = useCart();

  if (loading && cart.items.length === 0) return <Spinner label="Chargement du panier…" />;

  if (cart.items.length === 0) {
    return (
      <section className="container">
        <EmptyState title="Votre panier est vide">
          <Link to="/" className="btn btn--primary">
            Découvrir le catalogue
          </Link>
        </EmptyState>
      </section>
    );
  }

  const blocked = cart.items.some((i) => i.quantity > i.product.stock);

  return (
    <section className="container">
      <h1>Panier</h1>
      <div className="cart-layout">
        <ul className="cart-lines">
          {cart.items.map((item) => (
            <CartLine key={item.product.id} item={item} />
          ))}
        </ul>
        <aside className="summary" aria-label="Récapitulatif">
          <h2>Récapitulatif</h2>
          <dl>
            <div>
              <dt>Articles</dt>
              <dd>{cart.totalQuantity}</dd>
            </div>
            <div>
              <dt>Livraison</dt>
              <dd>Offerte</dd>
            </div>
            <div className="summary__total">
              <dt>Total</dt>
              <dd data-testid="cart-subtotal">{formatPrice(cart.subtotal)}</dd>
            </div>
          </dl>
          {blocked ? (
            <p className="alert alert--error">Ajustez les quantités en rupture pour continuer.</p>
          ) : (
            <Link to="/checkout" className="btn btn--primary btn--block">
              Passer au paiement
            </Link>
          )}
        </aside>
      </div>
    </section>
  );
}
