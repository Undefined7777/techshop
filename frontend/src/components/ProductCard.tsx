import { Link } from 'react-router-dom';
import type { Product } from '../types';
import { CATEGORY_LABELS, formatPrice } from '../utils/format';
import { PlusIcon } from './Icons';
import { ProductImage } from './ProductImage';

interface ProductCardProps {
  product: Product;
  onAdd: (productId: string) => void;
  adding?: boolean;
}

export function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <span className="badge badge--out">Rupture</span>;
  if (stock <= 5) return <span className="badge badge--low">Plus que {stock}</span>;
  return <span className="badge badge--ok">En stock</span>;
}

export function ProductCard({ product, onAdd, adding = false }: ProductCardProps) {
  const outOfStock = product.stock === 0;

  return (
    <article className={`card ${outOfStock ? 'card--out' : ''}`} aria-label={product.name}>
      <Link to={`/products/${product.id}`} className="card__media" tabIndex={-1} aria-hidden="true">
        <ProductImage src={product.image} alt="" />
        <span className="card__tag">{CATEGORY_LABELS[product.category] ?? product.category}</span>
      </Link>
      <div className="card__body">
        <div className="card__meta">
          {product.brand && <span className="card__brand">{product.brand}</span>}
          <StockBadge stock={product.stock} />
        </div>
        <h3 className="card__title">
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>
        <div className="card__footer">
          <p className="price">{formatPrice(product.price)}</p>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            disabled={outOfStock || adding}
            onClick={() => onAdd(product.id)}
            aria-label={`Ajouter ${product.name} au panier`}
          >
            {!adding && !outOfStock && <PlusIcon width={16} height={16} />}
            {adding ? 'Ajout…' : outOfStock ? 'Indisponible' : 'Ajouter'}
          </button>
        </div>
      </div>
    </article>
  );
}
