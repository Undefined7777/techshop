const Product = require('../models/Product');
const { CATEGORIES } = require('../models/Product');
const AppError = require('../utils/AppError');

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name: { name: 1 },
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function listProducts(req, res) {
  const { category, search, minPrice, maxPrice, inStock, sort, page, limit } = req.validated.query;

  const filter = { isActive: true };
  if (category) filter.category = category;
  if (inStock) filter.stock = { $gt: 0 };
  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.price = {};
    if (minPrice !== undefined) filter.price.$gte = minPrice;
    if (maxPrice !== undefined) filter.price.$lte = maxPrice;
  }
  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { description: regex }, { brand: regex }];
  }

  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort(SORTS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), limit });
}

async function listCategories(_req, res) {
  const counts = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const byCategory = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  res.json(CATEGORIES.map((slug) => ({ slug, count: byCategory[slug] || 0 })));
}

async function getProduct(req, res) {
  const product = await Product.findOne({ _id: req.validated.params.id, isActive: true });
  if (!product) throw AppError.notFound('Produit introuvable');
  res.json(product);
}

async function createProduct(req, res) {
  const product = await Product.create(req.validated.body);
  res.status(201).json(product);
}

async function updateProduct(req, res) {
  const product = await Product.findByIdAndUpdate(req.validated.params.id, req.validated.body, {
    new: true,
    runValidators: true,
  });
  if (!product) throw AppError.notFound('Produit introuvable');
  res.json(product);
}

/** Suppression logique : les commandes passées gardent leur référence. */
async function deleteProduct(req, res) {
  const product = await Product.findByIdAndUpdate(
    req.validated.params.id,
    { isActive: false },
    { new: true },
  );
  if (!product) throw AppError.notFound('Produit introuvable');
  res.status(204).end();
}

module.exports = {
  listProducts,
  listCategories,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
};
