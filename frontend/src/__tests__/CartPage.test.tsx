import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartPage } from '../pages/CartPage';
import { cartService } from '../services/cartService';
import { makeCart, makeProduct } from '../test/fixtures';
import { renderWithProviders } from '../test/renderWithProviders';

jest.mock('../services/cartService');
const mockedCart = jest.mocked(cartService);

const keyboard = makeProduct({ id: 'p1', name: 'Clavier mécanique', price: 100000, stock: 5 });
const mouse = makeProduct({ id: 'p2', name: 'Souris', price: 50000, stock: 5 });

beforeEach(() => {
  jest.resetAllMocks();
});

describe('<CartPage />', () => {
  it('affiche un état vide avec un lien vers le catalogue', async () => {
    mockedCart.get.mockResolvedValue(makeCart());
    renderWithProviders(<CartPage />);
    expect(await screen.findByText('Votre panier est vide')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /découvrir le catalogue/i })).toHaveAttribute('href', '/');
  });

  it('liste les articles et le total calculé par le serveur', async () => {
    mockedCart.get.mockResolvedValue(
      makeCart([
        { product: keyboard, quantity: 2 },
        { product: mouse, quantity: 1 },
      ]),
    );
    renderWithProviders(<CartPage />);

    expect(await screen.findByRole('listitem', { name: 'Clavier mécanique' })).toBeInTheDocument();
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent(/250\sDT/);
    expect(screen.getByRole('link', { name: /passer au paiement/i })).toHaveAttribute('href', '/checkout');
  });

  it('augmente la quantité via le stepper', async () => {
    mockedCart.get.mockResolvedValue(makeCart([{ product: keyboard, quantity: 1 }]));
    mockedCart.updateItem.mockResolvedValue(makeCart([{ product: keyboard, quantity: 2 }]));
    renderWithProviders(<CartPage />);

    const line = await screen.findByRole('listitem', { name: 'Clavier mécanique' });
    await userEvent.click(within(line).getByRole('button', { name: /augmenter/i }));

    expect(mockedCart.updateItem).toHaveBeenCalledWith('p1', 2);
    expect(await within(line).findByTestId('quantity')).toHaveTextContent('2');
    expect(screen.getByTestId('cart-subtotal')).toHaveTextContent(/200\sDT/);
  });

  it('bloque l’augmentation au-delà du stock', async () => {
    mockedCart.get.mockResolvedValue(makeCart([{ product: makeProduct({ ...keyboard, stock: 2 }), quantity: 2 }]));
    renderWithProviders(<CartPage />);
    const line = await screen.findByRole('listitem', { name: 'Clavier mécanique' });
    expect(within(line).getByRole('button', { name: /augmenter/i })).toBeDisabled();
  });

  it('retire un article', async () => {
    mockedCart.get.mockResolvedValue(
      makeCart([
        { product: keyboard, quantity: 1 },
        { product: mouse, quantity: 1 },
      ]),
    );
    mockedCart.removeItem.mockResolvedValue(makeCart([{ product: mouse, quantity: 1 }]));
    renderWithProviders(<CartPage />);

    await userEvent.click(await screen.findByRole('button', { name: 'Retirer Clavier mécanique' }));

    expect(mockedCart.removeItem).toHaveBeenCalledWith('p1');
    expect(screen.queryByRole('listitem', { name: 'Clavier mécanique' })).not.toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'Souris' })).toBeInTheDocument();
  });

  it('empêche le paiement si une quantité dépasse le stock', async () => {
    mockedCart.get.mockResolvedValue(makeCart([{ product: makeProduct({ ...keyboard, stock: 1 }), quantity: 3 }]));
    renderWithProviders(<CartPage />);
    expect(await screen.findByText(/ajustez les quantités/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /passer au paiement/i })).not.toBeInTheDocument();
  });
});
