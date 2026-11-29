/**
 * Peuple la base avec le catalogue de démonstration et un compte admin.
 * Usage : npm run seed            (remplace les produits)
 *         npm run seed -- --keep  (ajoute sans supprimer)
 */
const { connectDB, disconnectDB } = require('../config/db');
const Product = require('../models/Product');
const User = require('../models/User');
const products = require('./products');

async function seed() {
  await connectDB();
  const keep = process.argv.includes('--keep');

  if (!keep) {
    await Product.deleteMany({});
    console.log('[seed] produits existants supprimés');
  }
  const created = await Product.insertMany(products);
  console.log(`[seed] ${created.length} produits insérés`);

  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@techshop.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin12345!';
  if (!(await User.exists({ email: adminEmail }))) {
    await User.create({ name: 'Admin', email: adminEmail, password: adminPassword, role: 'admin' });
    console.log(`[seed] compte admin créé : ${adminEmail}`);
  }

  await disconnectDB();
}

seed().catch(async (err) => {
  console.error('[seed] échec :', err);
  await disconnectDB();
  process.exit(1);
});
