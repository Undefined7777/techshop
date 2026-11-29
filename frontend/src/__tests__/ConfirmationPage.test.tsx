import { act, screen } from '@testing-library/react';
import { ConfirmationPage, MAX_POLLS, POLL_INTERVAL_MS } from '../pages/ConfirmationPage';
import { cartService } from '../services/cartService';
import { orderService } from '../services/orderService';
import { makeCart, makeOrder } from '../test/fixtures';
import { renderWithProviders } from '../test/renderWithProviders';

jest.mock('../services/cartService');
jest.mock('../services/orderService');

const mockedOrders = jest.mocked(orderService);
const mockedCart = jest.mocked(cartService);

const renderPage = () =>
  renderWithProviders(<ConfirmationPage />, {
    route: '/confirmation/65a0000000000000abcdef12?payment_intent=pi_123',
    path: '/confirmation/:orderId',
  });

beforeEach(() => {
  jest.resetAllMocks();
  mockedCart.get.mockResolvedValue(makeCart());
});

afterEach(() => {
  jest.useRealTimers();
});

describe('<ConfirmationPage />', () => {
  it('affiche une commande payée et resynchronise le panier', async () => {
    mockedOrders.get.mockResolvedValue(makeOrder());
    renderPage();

    expect(await screen.findByRole('heading', { name: /commande confirmée/i })).toBeInTheDocument();
    expect(screen.getByTestId('order-status')).toHaveTextContent('Payée');
    expect(screen.getByText('#ABCDEF12')).toBeInTheDocument();
    expect(mockedOrders.get).toHaveBeenCalledWith('65a0000000000000abcdef12', 'pi_123');
    // 1 appel au montage + 1 après confirmation du paiement
    expect(mockedCart.get).toHaveBeenCalledTimes(2);
  });

  it('interroge l’API tant que la commande est en attente', async () => {
    jest.useFakeTimers();
    mockedOrders.get
      .mockResolvedValueOnce(makeOrder({ status: 'pending' }))
      .mockResolvedValueOnce(makeOrder({ status: 'paid' }));
    renderPage();

    expect(await screen.findByRole('heading', { name: /en cours de validation/i })).toBeInTheDocument();

    await act(async () => {
      jest.advanceTimersByTime(POLL_INTERVAL_MS);
    });

    expect(await screen.findByRole('heading', { name: /commande confirmée/i })).toBeInTheDocument();
    expect(mockedOrders.get).toHaveBeenCalledTimes(2);
  });

  it('abandonne après le nombre maximal de tentatives', async () => {
    jest.useFakeTimers();
    mockedOrders.get.mockResolvedValue(makeOrder({ status: 'pending' }));
    renderPage();
    await screen.findByRole('heading', { name: /en cours de validation/i });

    for (let i = 0; i < MAX_POLLS; i += 1) {
      await act(async () => {
        jest.advanceTimersByTime(POLL_INTERVAL_MS);
      });
    }

    expect(mockedOrders.get).toHaveBeenCalledTimes(MAX_POLLS);
    expect(screen.getByText(/plus de temps que prévu/i)).toBeInTheDocument();
  });

  it('indique le montant débité en euros', async () => {
    mockedOrders.get.mockResolvedValue(makeOrder({ chargeAmount: 7588, chargeCurrency: 'eur', exchangeRate: 3.4 }));
    renderPage();
    expect(await screen.findByTestId('charged-amount')).toHaveTextContent(/75,88\s€/);
  });

  it('propose de revenir au panier en cas d’échec', async () => {
    mockedOrders.get.mockResolvedValue(makeOrder({ status: 'failed' }));
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Paiement refusé' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /retour au panier/i })).toHaveAttribute('href', '/cart');
  });

  it('affiche une erreur si la commande est introuvable', async () => {
    mockedOrders.get.mockRejectedValue(new Error('Commande introuvable'));
    renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('Commande introuvable');
  });
});
