const Product = require('../../src/models/Product');
const User = require('../../src/models/User');
const { signToken } = require('../../src/middleware/auth');

let counter = 0;

async function createProduct(overrides = {}) {
  counter += 1;
  return Product.create({
    name: `Produit test ${counter}`,
    description: 'Un produit de test',
    price: 10000,
    category: 'accessories',
    stock: 10,
    ...overrides,
  });
}

async function createUser(overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: 'Jane Doe',
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  });
  return { user, token: signToken(user) };
}

const checkoutPayload = {
  email: 'client@example.com',
  shippingAddress: {
    fullName: 'Client Test',
    line1: '1 rue de la Paix',
    city: 'Tunis',
    postalCode: '1000',
    country: 'tn',
  },
};

module.exports = { createProduct, createUser, checkoutPayload };
