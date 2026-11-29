import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PaymentForm } from '../components/PaymentForm';

const mockConfirmPayment = jest.fn();
let mockStripe: { confirmPayment: jest.Mock } | null = { confirmPayment: mockConfirmPayment };

// Stripe Elements est remplacé par des doublures : aucun iframe ni réseau.
jest.mock('@stripe/react-stripe-js', () => ({
  PaymentElement: () => <div data-testid="payment-element" />,
  useStripe: () => mockStripe,
  useElements: () => ({}),
}));

function renderForm() {
  render(
    <MemoryRouter initialEntries={['/checkout']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        <Route path="/checkout" element={<PaymentForm orderId="order-1" amount={258000} currency="tnd" />} />
        <Route path="/confirmation/:orderId" element={<p>Page de confirmation</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockConfirmPayment.mockReset();
  mockStripe = { confirmPayment: mockConfirmPayment };
});

describe('<PaymentForm />', () => {
  it('affiche le Payment Element et le montant', () => {
    renderForm();
    expect(screen.getByTestId('payment-element')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /payer 258\sDT/i })).toBeEnabled();
  });

  it('désactive le bouton tant que Stripe n’est pas chargé', () => {
    mockStripe = null;
    renderForm();
    expect(screen.getByRole('button', { name: /payer/i })).toBeDisabled();
  });

  it('affiche l’erreur renvoyée par Stripe', async () => {
    mockConfirmPayment.mockResolvedValue({ error: { message: 'Votre carte a été refusée.' } });
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: /payer/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Votre carte a été refusée.');
    expect(screen.getByRole('button', { name: /payer/i })).toBeEnabled();
  });

  it('redirige vers la confirmation après un paiement réussi', async () => {
    mockConfirmPayment.mockResolvedValue({ paymentIntent: { id: 'pi_123', status: 'succeeded' } });
    renderForm();

    await userEvent.click(screen.getByRole('button', { name: /payer/i }));

    expect(await screen.findByText('Page de confirmation')).toBeInTheDocument();
    expect(mockConfirmPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        redirect: 'if_required',
        confirmParams: { return_url: 'http://localhost/confirmation/order-1' },
      }),
    );
  });
});
