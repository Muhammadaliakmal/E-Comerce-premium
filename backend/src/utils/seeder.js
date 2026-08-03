/**
 * Seed script: creates a default admin, a few categories and sample products.
 * Usage:
 *   npm run seed          -> insert/update sample data
 *   npm run seed:destroy  -> remove seeded sample data
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');

const run = async () => {
  await connectDB();
  const destroy = process.argv.includes('--destroy');

  try {
    if (destroy) {
      await Product.deleteMany({});
      await Category.deleteMany({});
      console.log('🗑️  Products and categories removed');
      await mongoose.connection.close();
      process.exit(0);
    }

    // --- Admin user ---
    const adminEmail = process.env.ADMIN_EMAIL || 'admin@example.com';
    let admin = await User.findOne({ email: adminEmail });
    if (!admin) {
      admin = await User.create({
        name: process.env.ADMIN_NAME || 'Admin',
        email: adminEmail,
        password: process.env.ADMIN_PASSWORD || 'admin12345',
        role: 'admin',
      });
      console.log(`👤 Admin created: ${adminEmail}`);
    } else {
      console.log(`👤 Admin already exists: ${adminEmail}`);
    }

    // --- Categories ---
    const categoryData = [
      { name: 'Electronics', description: 'Phones, laptops and gadgets' },
      { name: 'Fashion', description: 'Clothing and accessories' },
      { name: 'Home & Living', description: 'Furniture and decor' },
    ];
    const categories = {};
    for (const c of categoryData) {
      let cat = await Category.findOne({ name: c.name });
      if (!cat) cat = await Category.create(c);
      categories[c.name] = cat;
    }
    console.log(`🏷️  ${Object.keys(categories).length} categories ready`);

    // --- Sample products ---
    const sample = [
      {
        name: 'Wireless Noise-Cancelling Headphones',
        description: 'Over-ear Bluetooth headphones with 30h battery life.',
        brand: 'AudioMax',
        category: categories['Electronics']._id,
        price: 8999,
        compareAtPrice: 11999,
        countInStock: 25,
        isFeatured: true,
        images: [],
      },
      {
        name: 'Smart Fitness Watch',
        description: 'Heart-rate, sleep and step tracking with GPS.',
        brand: 'FitPro',
        category: categories['Electronics']._id,
        price: 5499,
        countInStock: 40,
        isFeatured: true,
        images: [],
      },
      {
        name: 'Classic Cotton T-Shirt',
        description: 'Soft breathable 100% cotton crew-neck tee.',
        brand: 'UrbanWear',
        category: categories['Fashion']._id,
        price: 1299,
        countInStock: 100,
        images: [],
      },
      {
        name: 'Ceramic Table Lamp',
        description: 'Warm-light bedside lamp with fabric shade.',
        brand: 'HomeGlow',
        category: categories['Home & Living']._id,
        price: 3499,
        countInStock: 15,
        images: [],
      },
    ];

    let created = 0;
    for (const p of sample) {
      const exists = await Product.findOne({ name: p.name });
      if (!exists) {
        await Product.create(p);
        created += 1;
      }
    }
    console.log(`📦 ${created} new sample products inserted`);

    console.log('✅ Seeding complete');
    await mongoose.connection.close();
    process.exit(0);
  } catch (err) {
    console.error(`❌ Seeder error: ${err.message}`);
    await mongoose.connection.close();
    process.exit(1);
  }
};

run();
