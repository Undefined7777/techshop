import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { CartProvider } from '../context/CartContext';

interface Options {
  route?: string;
  /** Motif de route, pour les pages qui lisent useParams */
  path?: string;
}

/** Rend un composant avec routeur, authentification et panier réels. */
export function renderWithProviders(ui: ReactElement, { route = '/', path = '*' }: Options = {}) {
  return render(
    <MemoryRouter initialEntries={[route]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <CartProvider>
          <Routes>
            <Route path={path} element={ui} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}
