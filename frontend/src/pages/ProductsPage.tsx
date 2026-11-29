import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { EmptyState, ErrorMessage, Spinner } from '../components/Feedback';
import {
  ArrowRightIcon,
  LockIcon,
  SearchIcon,
  ShieldIcon,
  SupportIcon,
  TruckIcon,
} from '../components/Icons';
import { ProductCard } from '../components/ProductCard';
import { useCart } from '../context/CartContext';
import { getErrorMessage } from '../services/api';
import { productService } from '../services/productService';
import type { Category, CategoryCount, ProductPage, ProductQuery } from '../types';
import { CATEGORY_LABELS } from '../utils/format';

const SORT_OPTIONS: { value: NonNullable<ProductQuery['sort']>; label: string }[] = [
  { value: 'newest', label: 'Nouveautés' },
  { value: 'price_asc', label: 'Prix croissant' },
  { value: 'price_desc', label: 'Prix décroissant' },
  { value: 'name', label: 'Nom (A→Z)' },
];

export function ProductsPage() {
  const [params, setParams] = useSearchParams();
  const { addItem, pending } = useCart();

  const query: ProductQuery = {
    category: (params.get('category') as Category | null) ?? undefined,
    search: params.get('search') ?? undefined,
    sort: (params.get('sort') as ProductQuery['sort']) ?? 'newest',
    page: Number(params.get('page') ?? 1) || 1,
    inStock: params.get('inStock') === 'true',
  };
  const queryKey = params.toString();

  const [data, setData] = useState<ProductPage | null>(null);
  const [categories, setCategories] = useState<CategoryCount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState(query.search ?? '');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await productService.list({ ...query, limit: 12 }));
    } catch (err) {
      setError(getErrorMessage(err, 'Impossible de charger les produits'));
    } finally {
      setLoading(false);
    }
    // queryKey résume entièrement `query`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queryKey]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    productService
      .categories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  function updateParams(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  }

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    updateParams({ search: searchInput.trim() || undefined });
  }

  return (
    <section className="container">
      <div className="hero">
        <img className="hero__bg" src="/hero.jpg" alt="" aria-hidden="true" />
        <div className="hero__content">
          <p className="eyebrow eyebrow--accent">Matériel informatique · Tunisie</p>
          <h1>
            Le setup de vos <em>ambitions</em>.
          </h1>
          <p className="hero__lead">
            Portables, composants, écrans et réseau sélectionnés pour durer. Prix en dinars, stock en temps réel,
            paiement sécurisé.
          </p>
          <div className="hero__actions">
            <a href="#catalogue" className="btn btn--primary">
              Explorer le catalogue <ArrowRightIcon width={18} height={18} />
            </a>
            <button type="button" className="btn btn--glass" onClick={() => updateParams({ category: 'components' })}>
              Composants PC
            </button>
          </div>
        </div>
      </div>

      <ul className="perks" aria-label="Nos engagements">
        <li>
          <TruckIcon />
          <div>
            <strong>Livraison 24–72 h</strong>
            <span>Partout en Tunisie</span>
          </div>
        </li>
        <li>
          <LockIcon />
          <div>
            <strong>Paiement sécurisé</strong>
            <span>Carte bancaire via Stripe</span>
          </div>
        </li>
        <li>
          <ShieldIcon />
          <div>
            <strong>Garantie 1 an</strong>
            <span>Sur tout le catalogue</span>
          </div>
        </li>
        <li>
          <SupportIcon />
          <div>
            <strong>Conseil expert</strong>
            <span>Du lundi au samedi</span>
          </div>
        </li>
      </ul>

      <div className="section-head" id="catalogue">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h2>{query.category ? CATEGORY_LABELS[query.category] : 'Tous les produits'}</h2>
        </div>
        {data && (
          <span className="section-head__count">
            {data.total} produit{data.total > 1 ? 's' : ''}
          </span>
        )}
      </div>

      <div className="toolbar">
        <form className="search" role="search" onSubmit={handleSearch}>
          <SearchIcon className="search__icon" width={18} height={18} />
          <input
            type="search"
            placeholder="Rechercher un produit, une marque…"
            aria-label="Rechercher"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
          />
          <button type="submit" className="btn btn--ghost">
            Rechercher
          </button>
        </form>
        <label className="select">
          <span className="sr-only">Trier par</span>
          <select value={query.sort} onChange={(e) => updateParams({ sort: e.target.value })} aria-label="Trier par">
            {SORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={query.inStock}
            onChange={(e) => updateParams({ inStock: e.target.checked ? 'true' : undefined })}
          />
          En stock uniquement
        </label>
      </div>

      <div className="chips" role="tablist" aria-label="Catégories">
        <button
          type="button"
          role="tab"
          aria-selected={!query.category}
          className={`chip ${!query.category ? 'chip--active' : ''}`}
          onClick={() => updateParams({ category: undefined })}
        >
          Tout
        </button>
        {categories
          .filter((c) => c.count > 0)
          .map((c) => (
            <button
              key={c.slug}
              type="button"
              role="tab"
              aria-selected={query.category === c.slug}
              className={`chip ${query.category === c.slug ? 'chip--active' : ''}`}
              onClick={() => updateParams({ category: c.slug })}
            >
              {CATEGORY_LABELS[c.slug]} <span className="chip__count">{c.count}</span>
            </button>
          ))}
      </div>

      {loading && !data && <Spinner label="Chargement des produits…" />}
      {error && <ErrorMessage message={error} onRetry={load} />}

      {data && !error && (
        <>
          {data.items.length === 0 ? (
            <EmptyState title="Aucun produit trouvé">
              <p>Essayez une autre recherche ou une autre catégorie.</p>
            </EmptyState>
          ) : (
            <div className={`grid ${loading ? 'grid--loading' : ''}`} aria-busy={loading}>
              {data.items.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={(id) => void addItem(id)}
                  adding={pending.has(product.id)}
                />
              ))}
            </div>
          )}

          {data.pages > 1 && (
            <nav className="pagination" aria-label="Pagination">
              <button
                type="button"
                className="btn btn--ghost"
                disabled={data.page <= 1}
                onClick={() => updateParams({ page: String(data.page - 1) })}
              >
                ← Précédent
              </button>
              <span>
                Page {data.page} / {data.pages}
              </span>
              <button
                type="button"
                className="btn btn--ghost"
                disabled={data.page >= data.pages}
                onClick={() => updateParams({ page: String(data.page + 1) })}
              >
                Suivant →
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
