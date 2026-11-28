const mongoose = require('mongoose');
const env = require('../config/env');
const Organisation = require('../models/Organisation');
const User = require('../models/User');

const ORGANISATIONS = [
  { name: "Rubik's Work", slug: 'rubiks-work', order: 1 },
  { name: 'Logica Work', slug: 'logica-work', order: 2 },
  { name: 'Neutrinowork', slug: 'neutrinowork', order: 3 },
];

/** Idempotent: upserts the three organisations by slug. */
async function seedOrganisations() {
  for (const org of ORGANISATIONS) {
    await Organisation.updateOne({ slug: org.slug }, { $set: org }, { upsert: true });
  }
  return Organisation.find().sort({ order: 1 });
}

/**
 * Creates the default admin from ADMIN_EMAIL / ADMIN_PASSWORD if no user with that email exists.
 * Pass { resetPassword: true } to force the password back to ADMIN_PASSWORD.
 */
async function seedAdmin({ resetPassword = false } = {}) {
  const { email, password, name } = env.admin;
  if (!email || !password) {
    console.warn('[seed] ADMIN_EMAIL / ADMIN_PASSWORD not set — skipping default admin.');
    return null;
  }

  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) {
    if (resetPassword) {
      existing.passwordHash = await User.hashPassword(password);
      existing.role = 'admin';
      await existing.save();
      console.log(`[seed] Admin ${email} already existed — password reset from env.`);
    }
    return existing;
  }

  const orgs = await Organisation.find();
  const admin = await User.create({
    name,
    email,
    passwordHash: await User.hashPassword(password),
    role: 'admin',
    organisations: orgs.map((o) => o._id),
  });
  console.log(`[seed] Created default admin ${email}`);
  return admin;
}

module.exports = { seedOrganisations, seedAdmin, ORGANISATIONS };

// `npm run seed`
if (require.main === module) {
  (async () => {
    try {
      await mongoose.connect(env.mongoUri);
      const orgs = await seedOrganisations();
      console.log(`[seed] Organisations ready: ${orgs.map((o) => o.name).join(', ')}`);
      await seedAdmin({ resetPassword: process.argv.includes('--reset-admin') });
      console.log('[seed] Done.');
    } catch (err) {
      console.error('[seed] Failed:', err.message);
      process.exitCode = 1;
    } finally {
      await mongoose.disconnect();
    }
  })();
}
