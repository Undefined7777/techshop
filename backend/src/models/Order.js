const mongoose = require('mongoose');
const env = require('../config/env');

const ORDER_STATUSES = ['pending', 'paid', 'failed', 'canceled'];

// Les items sont "figés" au moment de la commande : on copie le nom et le
// prix pour que l'historique reste juste même si le catalogue change.
const orderItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    image: { type: String },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    line1: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 2 },
  },
  { _id: false },
);

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    cart: { type: mongoose.Schema.Types.ObjectId, ref: 'Cart' },
    cartToken: { type: String, index: true },
    email: {
      type: String,
      required: [true, "L'e-mail est obligatoire"],
      trim: true,
      lowercase: true,
      match: [/^\S+@\S+\.\S+$/, 'E-mail invalide'],
    },
    shippingAddress: { type: shippingAddressSchema, required: true },
    items: {
      type: [orderItemSchema],
      validate: { validator: (items) => items.length > 0, message: 'La commande est vide' },
    },
    totalAmount: { type: Number, required: true, min: 0 }, // unité mineure (millimes)
    currency: { type: String, required: true, default: () => env.currency },
    // Montant réellement débité par Stripe (ex. en EUR quand les prix sont en TND).
    chargeAmount: { type: Number, min: 0 },
    chargeCurrency: { type: String },
    exchangeRate: { type: Number, min: 0 },
    status: { type: String, enum: ORDER_STATUSES, default: 'pending', index: true },
    stripePaymentIntentId: { type: String, unique: true, sparse: true },
    paidAt: { type: Date },
    stockDecremented: { type: Boolean, default: false },
  },
  { timestamps: true },
);

orderSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    delete ret._id;
    delete ret.cartToken;
    return ret;
  },
});

const Order = mongoose.model('Order', orderSchema);

module.exports = Order;
module.exports.ORDER_STATUSES = ORDER_STATUSES;
