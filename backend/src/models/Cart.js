const crypto = require('crypto');
const mongoose = require('mongoose');
const env = require('../config/env');

const MAX_QUANTITY_PER_ITEM = 20;

const computeExpiry = () => new Date(Date.now() + env.cartTtlDays * 24 * 60 * 60 * 1000);

const cartItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    quantity: {
      type: Number,
      required: true,
      min: [1, 'La quantité minimale est 1'],
      max: [MAX_QUANTITY_PER_ITEM, `La quantité maximale est ${MAX_QUANTITY_PER_ITEM}`],
      validate: { validator: Number.isInteger, message: 'La quantité doit être un entier' },
    },
  },
  { _id: false },
);

const cartSchema = new mongoose.Schema(
  {
    // Jeton opaque transmis par le client (en-tête X-Cart-Token) pour les invités.
    token: {
      type: String,
      required: true,
      unique: true,
      default: () => crypto.randomUUID(),
    },
    // Renseigné quand le panier appartient à un utilisateur connecté.
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    items: { type: [cartItemSchema], default: [] },
    // Index TTL : MongoDB supprime automatiquement les paniers inactifs.
    expiresAt: { type: Date, default: computeExpiry, index: { expires: 0 } },
  },
  { timestamps: true },
);

// Un seul panier par utilisateur (les paniers invités ont user = null).
cartSchema.index(
  { user: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } },
);

cartSchema.methods.touch = function touch() {
  this.expiresAt = computeExpiry();
};

const Cart = mongoose.model('Cart', cartSchema);

module.exports = Cart;
module.exports.MAX_QUANTITY_PER_ITEM = MAX_QUANTITY_PER_ITEM;
