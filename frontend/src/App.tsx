import { Link, Route, Routes } from 'react-router-dom';
import { CartToast } from './components/CartToast';
import { EmptyState } from './components/Feedback';
import { Header } from './components/Header';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ConfirmationPage } from './pages/ConfirmationPage';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ProductsPage } from './pages/ProductsPage';

export function App() {
  return (
    <>
      <Header />
      <main className="main">
        <Routes>
          <Route path="/" element={<ProductsPage />} />
          <Route path="/products/:id" element={<ProductDetailPage />} />
          <Route path="/cart" element={<CartPage />} />
          <Route path="/checkout" element={<CheckoutPage />} />
          <Route path="/confirmation/:orderId" element={<ConfirmationPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="*"
            element={
              <section className="container">
                <EmptyState title="Page introuvable">
                  <Link to="/">Retour au catalogue</Link>
                </EmptyState>
              </section>
            }
          />
        </Routes>
      </main>
      <CartToast />
      <footer className="footer">
        <div className="container footer__grid">
          <div>
            <p className="logo__word">
              TECHSHOP<span className="logo__tld">.tn</span>
            </p>
            <p className="muted">
              Matériel informatique sélectionné, livré partout en Tunisie. Projet workshop fullstack React · Node.js ·
              MongoDB · Stripe.
            </p>
          </div>
          <div>
            <p className="footer__title">Boutique</p>
            <Link to="/">Catalogue</Link>
            <Link to="/cart">Panier</Link>
            <Link to="/orders">Mes commandes</Link>
          </div>
          <div>
            <p className="footer__title">Paiement</p>
            <span className="muted">Carte bancaire via Stripe</span>
            <span className="muted">Prix en dinars tunisiens (DT)</span>
            <span className="muted">Mode test : aucune transaction réelle</span>
          </div>
        </div>
        <div className="container footer__bottom">© {new Date().getFullYear()} TechShop · Tunis</div>
      </footer>
    </>
  );
}
