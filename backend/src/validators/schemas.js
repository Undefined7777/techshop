const mongoose = require('mongoose');
const { z } = require('zod');
const env = require('../config/env');
const { isValidUnitAmount, stepOf } = require('../utils/currency');
const { CATEGORIES } = require('../models/Product');
const { MAX_QUANTITY_PER_ITEM } = require('../models/Cart');

const objectId = z
  .string()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), { message: 'Identifiant invalide' });

const quantity = z.coerce.number().int().min(1).max(MAX_QUANTITY_PER_ITEM);

const productQuery = z.object({
  category: z.enum(CATEGORIES).optional(),
  search: z.string().trim().max(100).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  inStock: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z.enum(['newest', 'price_asc', 'price_desc', 'name']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const productBody = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(1).max(2000),
  price: z
    .number()
    .int()
    .min(0)
    .refine((value) => isValidUnitAmount(value, env.currency), {
      message: `Le prix doit être un multiple de ${stepOf(env.currency)} (unité mineure)`,
    }),
  category: z.enum(CATEGORIES),
  brand: z.string().trim().max(60).optional(),
  stock: z.number().int().min(0).default(0),
  // URL absolue ou chemin servi par le frontend (ex. /products/clavier.jpg)
  image: z
    .string()
    .trim()
    .refine((v) => /^https?:\/\//.test(v) || /^\/[\w\-./]+$/.test(v), { message: 'Image invalide' })
    .optional(),
  isActive: z.boolean().optional(),
});

const addCartItem = z.object({
  productId: objectId,
  quantity: quantity.default(1),
});

const updateCartItem = z.object({
  // 0 = suppression de la ligne
  quantity: z.coerce.number().int().min(0).max(MAX_QUANTITY_PER_ITEM),
});

const productIdParam = z.object({ productId: objectId });
const idParam = z.object({ id: objectId });

const checkout = z.object({
  email: z.string().trim().email(),
  shippingAddress: z.object({
    fullName: z.string().trim().min(2).max(100),
    line1: z.string().trim().min(3).max(200),
    city: z.string().trim().min(1).max(100),
    postalCode: z.string().trim().min(2).max(20),
    country: z
      .string()
      .trim()
      .length(2)
      .transform((c) => c.toUpperCase()),
  }),
});

const register = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

const login = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

module.exports = {
  productQuery,
  productBody,
  productUpdate: productBody.partial(),
  addCartItem,
  updateCartItem,
  productIdParam,
  idParam,
  checkout,
  register,
  login,
};
