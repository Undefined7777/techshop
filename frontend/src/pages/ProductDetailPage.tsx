import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorMessage, Spinner } from '../components/Feedback';
import { StockBadge } from '../components/ProductCard';
import { ProductImage } from '../components/ProductImage';
import { QuantityStepper } from '../components/QuantityStepper';
import { useCart } from '../context/CartContext';
import { getErrorMessage, getErrorStatus } from '../services/api';
import { productService } from '../services/productService';
import type { Product } from '../types';
import { CATEGORY_LABELS, formatPrice } from '../utils/format';

export function ProductDetailPage() {
  const { id = '' } = useParams();
  const { addItem, pending } = useCart();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setProduct(null);
    setError(null);
    productService
      .get(id)
      .then((p) => !cancelled && setProduct(p))
      .catch((err) => {
        if (cancelled) return;
        const status = getErrorStatus(err);
        setError(status === 404 || status === 400 ? 'Ce produit n’existe pas.' : getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (error) {
    return (
      <section className="container">
        <ErrorMessage message={error} />
        <Link to="/">← Retour au catalogue</Link>
      </section>
    );
  }
  if (!product) return <Spinner />;

  async function handleAdd() {
    if (!product) return;
    setAdded(false);
    if (await addItem(product.id, quantity)) setAdded(true);
  }

  return (
    <section className="container detail">
      <Link to="/" className="back-link">
        ← Catalogue
      </Link>
      <div className="detail__grid">
        <ProductImage src={product.image} alt={product.name} className="detail__image" />
        <div className="detail__info">
          <p className="eyebrow">
            {CATEGORY_LABELS[product.category]} {product.brand && `· ${product.brand}`}
          </p>
          <h1>{product.name}</h1>
          <p className="price price--lg">{formatPrice(product.price)}</p>
          <StockBadge stock={product.stock} />
          <p className="detail__desc">{product.description}</p>

          {product.stock > 0 && (
            <div className="detail__actions">
              <QuantityStepper
                label="Quantité"
                value={quantity}
                max={Math.min(product.stock, 20)}
                onChange={setQuantity}
              />
              <button
                type="button"
                className="btn btn--primary"
                onClick={handleAdd}
                disabled={pending.has(product.id)}
              >
                {pending.has(product.id) ? 'Ajout…' : 'Ajouter au panier'}
              </button>
            </div>
          )}
          {added && (
            <p className="alert alert--success" role="status">
              Ajouté au panier. <Link to="/cart">Voir le panier →</Link>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
