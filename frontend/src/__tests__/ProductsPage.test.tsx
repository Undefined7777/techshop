import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductsPage } from '../pages/ProductsPage';
import { cartService } from '../services/cartService';
import { productService } from '../services/productService';
import { makeCart, makeProduct } from '../test/fixtures';
import { renderWithProviders } from '../test/renderWithProviders';

jest.mock('../services/productService');
jest.mock('../services/cartService');

const mockedProducts = jest.mocked(productService);
const mockedCart = jest.mocked(cartService);

const keyboard = makeProduct({ id: 'p1', name: 'Clavier mécanique' });
const mouse = makeProduct({ id: 'p2', name: 'Souris sans fil', price: 7900 });

beforeEach(() => {
  jest.resetAllMocks();
  mockedCart.get.mockResolvedValue(makeCart());
  mockedProducts.categories.mockResolvedValue([
    { slug: 'peripherals', count: 2 },
    { slug: 'monitors', count: 0 },
  ]);
  mockedProducts.list.mockResolvedValue({ items: [keyboard, mouse], total: 2, page: 1, pages: 1, limit: 12 });
});

describe('<ProductsPage />', () => {
  it('affiche un indicateur de chargement puis la liste des produits', async () => {
    renderWithProviders(<ProductsPage />);
    expect(screen.getByRole('status')).toHaveTextContent(/chargement des produits/i);

    expect(await screen.findByRole('article', { name: 'Clavier mécanique' })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: 'Souris sans fil' })).toBeInTheDocument();
  });

  it('n’affiche que les catégories non vides', async () => {
    renderWithProviders(<ProductsPage />);
    expect(await screen.findByRole('tab', { name: /périphériques/i })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: /écrans/i })).not.toBeInTheDocument();
  });

  it('ajoute un produit au panier et met à jour l’état', async () => {
    mockedCart.addItem.mockResolvedValue(makeCart([{ product: keyboard, quantity: 1 }]));
    renderWithProviders(<ProductsPage />);

    await userEvent.click(await screen.findByRole('button', { name: /ajouter clavier mécanique/i }));

    expect(mockedCart.addItem).toHaveBeenCalledWith('p1', 1);
  });

  it('relance la recherche avec le terme saisi', async () => {
    renderWithProviders(<ProductsPage />);
    await screen.findByRole('article', { name: 'Clavier mécanique' });

    await userEvent.type(screen.getByRole('searchbox', { name: /rechercher/i }), 'souris');
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }));

    await waitFor(() =>
      expect(mockedProducts.list).toHaveBeenLastCalledWith(expect.objectContaining({ search: 'souris' })),
    );
  });

  it('filtre par catégorie', async () => {
    renderWithProviders(<ProductsPage />);
    await userEvent.click(await screen.findByRole('tab', { name: /périphériques/i }));
    await waitFor(() =>
      expect(mockedProducts.list).toHaveBeenLastCalledWith(expect.objectContaining({ category: 'peripherals' })),
    );
  });

  it('affiche un état vide', async () => {
    mockedProducts.list.mockResolvedValue({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
    renderWithProviders(<ProductsPage />);
    expect(await screen.findByText('Aucun produit trouvé')).toBeInTheDocument();
  });

  it('affiche une erreur et permet de réessayer', async () => {
    mockedProducts.list.mockRejectedValueOnce(new Error('Serveur indisponible'));
    renderWithProviders(<ProductsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Serveur indisponible');
    await userEvent.click(screen.getByRole('button', { name: 'Réessayer' }));

    expect(await screen.findByRole('article', { name: 'Clavier mécanique' })).toBeInTheDocument();
  });
});
