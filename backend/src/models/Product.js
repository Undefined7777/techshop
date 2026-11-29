const mongoose = require('mongoose');
const env = require('../config/env');
const { isValidUnitAmount, stepOf } = require('../utils/currency');

const CATEGORIES = [
  'laptops',
  'desktops',
  'components',
  'peripherals',
  'monitors',
  'storage',
  'networking',
  'accessories',
];

const isInteger = {
  validator: Number.isInteger,
  message: '{PATH} doit être un entier',
};

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Le nom est obligatoire'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, 'La description est obligatoire'],
      trim: true,
      maxlength: 2000,
    },
    // Prix stocké en unité mineure (millimes pour le TND : 1 DT = 1000),
    // entier pour éviter les erreurs d'arrondi et parler le langage de Stripe.
    price: {
      type: Number,
      required: [true, 'Le prix est obligatoire'],
      min: [0, 'Le prix ne peut pas être négatif'],
      validate: {
        validator: (value) => isValidUnitAmount(value, env.currency),
        message: () => `Le prix doit être un entier multiple de ${stepOf(env.currency)} (unité mineure)`,
      },
    },
    category: {
      type: String,
      required: [true, 'La catégorie est obligatoire'],
      enum: { values: CATEGORIES, message: 'Catégorie inconnue : {VALUE}' },
      index: true,
    },
    brand: { type: String, trim: true, maxlength: 60 },
    stock: {
      type: Number,
      required: true,
      min: [0, 'Le stock ne peut pas être négatif'],
      default: 0,
      validate: isInteger,
    },
    image: {
      type: String,
      trim: true,
      default: 'https://placehold.co/600x400?text=TechShop',
    },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

productSchema.index({ name: 'text', description: 'text', brand: 'text' });

productSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => {
    delete ret._id;
    return ret;
  },
});

const Product = mongoose.model('Product', productSchema);

module.exports = Product;
module.exports.CATEGORIES = CATEGORIES;
