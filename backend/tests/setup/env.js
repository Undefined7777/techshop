// Chargé avant tout module : configuration déterministe pour les tests.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.STRIPE_SECRET_KEY = 'sk_test_dummy_key_for_tests';
process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test_secret';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.CURRENCY = 'tnd';
// Stripe n'accepte pas le TND : débit en EUR, 1 EUR = 3,40 TND.
process.env.CHARGE_CURRENCY = 'eur';
process.env.CHARGE_EXCHANGE_RATE = '3.4';
