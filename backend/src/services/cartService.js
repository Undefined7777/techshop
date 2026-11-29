const Cart = require('../models/Cart');
const { MAX_QUANTITY_PER_ITEM } = require('../models/Cart');

const CART_TOKEN_HEADER = 'x-cart-token';

/**
 * Identifie le panier courant :
 *  - utilisateur connecté → panier lié à son compte ;
 *  - visiteur → panier désigné par l'en-tête X-Cart-Token.
 */
async function findCart(req) {
  if (req.user) {
    return Cart.findOne({ user: req.user._id });
  }
  const token = req.get(CART_TOKEN_HEADER);
  if (!token) return null;
  return Cart.findOne({ token, user: null });
}

async function findOrCreateCart(req) {
  const existing = await findCart(req);
  if (existing) return existing;
  return Cart.create({ user: req.user ? req.user._id : null });
}

/** Représentation publique du panier, avec les produits peuplés et les totaux. */
async function serializeCart(cart) {
  if (!cart) {
    return { token: null, items: [], totalQuantity: 0, subtotal: 0 };
  }
  await cart.populate('items.product');

  const items = cart.items
    // Les produits supprimés ou désactivés disparaissent du panier affiché.
    .filter((item) => item.product && item.product.isActive)
    .map((item) => ({
      product: item.product.toJSON(),
      quantity: item.quantity,
      lineTotal: item.product.price * item.quantity,
    }));

  return {
    token: cart.token,
    items,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: items.reduce((sum, item) => sum + item.lineTotal, 0),
    expiresAt: cart.expiresAt,
  };
}

/**
 * Fusionne un panier invité dans le panier de l'utilisateur lors de la
 * connexion. Les quantités sont additionnées dans la limite autorisée.
 */
async function mergeGuestCartIntoUser(guestToken, user) {
  const userCart = await Cart.findOne({ user: user._id });
  const guestCart = guestToken ? await Cart.findOne({ token: guestToken, user: null }) : null;

  if (!guestCart) return userCart;

  if (!userCart) {
    guestCart.user = user._id;
    guestCart.touch();
    return guestCart.save();
  }

  for (const guestItem of guestCart.items) {
    const line = userCart.items.find((i) => i.product.equals(guestItem.product));
    if (line) {
      line.quantity = Math.min(line.quantity + guestItem.quantity, MAX_QUANTITY_PER_ITEM);
    } else {
      userCart.items.push({ product: guestItem.product, quantity: guestItem.quantity });
    }
  }
  userCart.touch();
  await userCart.save();
  await guestCart.deleteOne();
  return userCart;
}

module.exports = {
  CART_TOKEN_HEADER,
  findCart,
  findOrCreateCart,
  serializeCart,
  mergeGuestCartIntoUser,
};
