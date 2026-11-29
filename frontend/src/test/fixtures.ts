import type { Cart, Order, Product } from '../types';

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'p1',
    name: 'Clavier mécanique',
    description: 'Un clavier',
    price: 129000,
    category: 'peripherals',
    brand: 'Keyforge',
    stock: 10,
    image: 'https://example.com/clavier.png',
    isActive: true,
    ...overrides,
  };
}

export function makeCart(items: { product: Product; quantity: number }[] = []): Cart {
  const lines = items.map(({ product, quantity }) => ({ product, quantity, lineTotal: product.price * quantity }));
  return {
    token: items.length ? 'cart-token' : null,
    items: lines,
    totalQuantity: lines.reduce((n, l) => n + l.quantity, 0),
    subtotal: lines.reduce((n, l) => n + l.lineTotal, 0),
  };
}

export function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: '65a0000000000000abcdef12',
    email: 'client@example.com',
    items: [{ product: 'p1', name: 'Clavier mécanique', unitPrice: 129000, quantity: 2 }],
    totalAmount: 258000,
    currency: 'tnd',
    status: 'paid',
    shippingAddress: { fullName: 'Client', line1: '1 rue X', city: 'Tunis', postalCode: '1000', country: 'TN' },
    createdAt: '2026-11-20T10:00:00.000Z',
    ...overrides,
  };
}
