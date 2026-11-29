const Product = require('../models/Product');
const { MAX_QUANTITY_PER_ITEM } = require('../models/Cart');
const AppError = require('../utils/AppError');
const {
  CART_TOKEN_HEADER,
  findCart,
  findOrCreateCart,
  serializeCart,
} = require('../services/cartService');

async function sendCart(res, cart, status = 200) {
  const body = await serializeCart(cart);
  if (body.token) res.set(CART_TOKEN_HEADER, body.token);
  res.status(status).json(body);
}

async function loadSellableProduct(productId) {
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw AppError.notFound('Produit introuvable');
  return product;
}

function assertStock(product, quantity) {
  if (quantity > product.stock) {
    throw AppError.conflict(
      product.stock === 0
        ? `« ${product.name} » est en rupture de stock`
        : `Stock insuffisant pour « ${product.name} » (${product.stock} disponible(s))`,
      { productId: product.id, available: product.stock },
    );
  }
}

async function getCart(req, res) {
  const cart = await findCart(req);
  await sendCart(res, cart);
}

async function addItem(req, res) {
  const { productId, quantity } = req.validated.body;
  const product = await loadSellableProduct(productId);
  const cart = await findOrCreateCart(req);

  const line = cart.items.find((item) => item.product.equals(product._id));
  const nextQuantity = (line ? line.quantity : 0) + quantity;

  if (nextQuantity > MAX_QUANTITY_PER_ITEM) {
    throw AppError.badRequest(`Quantité maximale par article : ${MAX_QUANTITY_PER_ITEM}`);
  }
  assertStock(product, nextQuantity);

  if (line) line.quantity = nextQuantity;
  else cart.items.push({ product: product._id, quantity });

  cart.touch();
  await cart.save();
  await sendCart(res, cart, line ? 200 : 201);
}

async function updateItem(req, res) {
  const { productId } = req.validated.params;
  const { quantity } = req.validated.body;

  const cart = await findCart(req);
  const line = cart && cart.items.find((item) => item.product.equals(productId));
  if (!line) throw AppError.notFound("Cet article n'est pas dans le panier");

  if (quantity === 0) {
    cart.items = cart.items.filter((item) => !item.product.equals(productId));
  } else {
    const product = await loadSellableProduct(productId);
    assertStock(product, quantity);
    line.quantity = quantity;
  }

  cart.touch();
  await cart.save();
  await sendCart(res, cart);
}

async function removeItem(req, res) {
  const { productId } = req.validated.params;
  const cart = await findCart(req);
  const exists = cart && cart.items.some((item) => item.product.equals(productId));
  if (!exists) throw AppError.notFound("Cet article n'est pas dans le panier");

  cart.items = cart.items.filter((item) => !item.product.equals(productId));
  cart.touch();
  await cart.save();
  await sendCart(res, cart);
}

async function clearCart(req, res) {
  const cart = await findCart(req);
  if (cart) {
    cart.items = [];
    cart.touch();
    await cart.save();
  }
  await sendCart(res, cart);
}

module.exports = { getCart, addItem, updateItem, removeItem, clearCart };
