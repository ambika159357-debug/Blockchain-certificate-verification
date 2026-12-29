require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const { connectDatabase } = require('../config/database');
const User = require('../models/User');

async function seedAdmin() {
  const name = process.env.ADMIN_NAME || 'System Administrator';
  const email = (process.env.ADMIN_EMAIL || 'admin@institution.edu').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 8) {
    console.error('Error: Set ADMIN_PASSWORD (at least 8 characters) in .env or environment before running seedAdmin.');
    process.exit(1);
  }

  await connectDatabase();

  const existing = await User.findOne({ email });
  if (existing) {
    console.log(`Admin account already exists for ${email}.`);
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await User.create({
    name,
    email,
    passwordHash,
    role: 'admin',
    emailVerified: true,
    accountStatus: 'active',
    isActive: true
  });

  console.log(`Initial admin account created for ${email}.`);
  await mongoose.disconnect();
}

seedAdmin().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
