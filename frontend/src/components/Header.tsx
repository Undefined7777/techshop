import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { CartIcon, LogoutIcon, UserIcon } from './Icons';

export function Header() {
  const { cart } = useCart();
  const { user, logout } = useAuth();

  return (
    <header className="header">
      <div className="topbar">
        <div className="container topbar__inner">
          <span>Livraison partout en Tunisie · 24–72 h</span>
          <span className="topbar__right">Paiement 100 % sécurisé</span>
        </div>
      </div>
      <div className="container header__inner">
        <Link to="/" className="logo" aria-label="TechShop, accueil">
          <span className="logo__mark" aria-hidden="true" />
          <span className="logo__word">
            TECHSHOP<span className="logo__tld">.tn</span>
          </span>
        </Link>

        <nav className="nav" aria-label="Navigation principale">
          <NavLink to="/" end className="nav__catalog">
            Catalogue
          </NavLink>
          {user ? (
            <>
              <NavLink to="/orders" title="Mes commandes">
                <UserIcon width={18} height={18} />
                <span className="nav__label">Mes commandes</span>
              </NavLink>
              <button type="button" className="nav__button" onClick={logout} title="Déconnexion">
                <LogoutIcon width={18} height={18} />
                <span className="nav__label">Déconnexion</span>
              </button>
            </>
          ) : (
            <NavLink to="/login" title="Connexion">
              <UserIcon width={18} height={18} />
              <span className="nav__label">Connexion</span>
            </NavLink>
          )}
          <NavLink to="/cart" className="cart-link" aria-label={`Panier, ${cart.totalQuantity} article(s)`}>
            <CartIcon width={19} height={19} />
            <span className="cart-link__label">Panier</span>
            <span className="cart-link__count" data-testid="cart-count">
              {cart.totalQuantity}
            </span>
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
