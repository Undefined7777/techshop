/**
 * Tests unitaires du service Stripe : le SDK est entièrement mocké, aucun
 * appel réseau n'est effectué.
 */
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockRetrieve = jest.fn();
const mockConstructEvent = jest.fn();
const mockStripeConstructor = jest.fn();

// Fonction simple (et non jest.fn) pour survivre à jest.restoreAllMocks().
jest.mock('stripe', () =>
  function MockStripe(...args) {
    mockStripeConstructor(...args);
    return {
      paymentIntents: { create: mockCreate, update: mockUpdate, retrieve: mockRetrieve },
      webhooks: { constructEvent: mockConstructEvent },
    };
  },
);

const stripeService = require('../src/services/stripeService');
const AppError = require('../src/utils/AppError');

describe('stripeService', () => {
  beforeEach(() => {
    stripeService.resetClient();
    [mockCreate, mockUpdate, mockRetrieve, mockConstructEvent, mockStripeConstructor].forEach((m) => m.mockReset());
  });

  it('initialise le client une seule fois avec la clé secrète', async () => {
    mockRetrieve.mockResolvedValue({ id: 'pi_1' });
    await stripeService.retrievePaymentIntent('pi_1');
    await stripeService.retrievePaymentIntent('pi_1');
    expect(mockStripeConstructor).toHaveBeenCalledTimes(1);
    expect(mockStripeConstructor).toHaveBeenCalledWith('sk_test_dummy_key_for_tests', expect.any(Object));
  });

  it('crée un PaymentIntent avec les moyens de paiement automatiques', async () => {
    mockCreate.mockResolvedValue({ id: 'pi_1', client_secret: 'secret' });
    const result = await stripeService.createPaymentIntent({
      amount: 4990,
      currency: 'tnd',
      metadata: { orderId: 'o1' },
      receiptEmail: 'a@b.co',
    });
    expect(result.client_secret).toBe('secret');
    expect(mockCreate).toHaveBeenCalledWith({
      amount: 4990,
      currency: 'tnd',
      metadata: { orderId: 'o1' },
      receipt_email: 'a@b.co',
      automatic_payment_methods: { enabled: true },
    });
  });

  it.each([0, 1990, 2005, 10.5, -100])('refuse un montant invalide (%p)', async (amount) => {
    await expect(stripeService.createPaymentIntent({ amount })).rejects.toBeInstanceOf(AppError);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('délègue la vérification de signature au SDK avec le secret webhook', () => {
    mockConstructEvent.mockReturnValue({ type: 'payment_intent.succeeded' });
    const payload = Buffer.from('{}');
    const event = stripeService.constructWebhookEvent(payload, 't=1,v1=abc');
    expect(event.type).toBe('payment_intent.succeeded');
    expect(mockConstructEvent).toHaveBeenCalledWith(payload, 't=1,v1=abc', 'whsec_test_secret');
  });

  it('transforme une signature invalide en erreur 400', () => {
    mockConstructEvent.mockImplementation(() => {
      throw new Error('No signatures found');
    });
    expect(() => stripeService.constructWebhookEvent(Buffer.from('{}'), 'bad')).toThrow(
      expect.objectContaining({ statusCode: 400 }),
    );
  });

  it('exige l’en-tête de signature', () => {
    expect(() => stripeService.constructWebhookEvent(Buffer.from('{}'), undefined)).toThrow(
      expect.objectContaining({ statusCode: 400 }),
    );
    expect(mockConstructEvent).not.toHaveBeenCalled();
  });
});
