const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');
const { seedOrganisations, seedAdmin, seedChecklistTemplates } = require('./utils/seed');
const { runMigrations } = require('./utils/migrations');

async function start() {
  try {
    await connectDB();
    // First-run safety net: the organisations (and the env admin) always exist, and data migrations
    // (old global roles → per-organisation memberships) have run before the first request.
    await seedOrganisations();
    await runMigrations();
    await seedChecklistTemplates();
    await seedAdmin();

    const server = app.listen(env.port, () => {
      console.log(`[server] API listening on port ${env.port} (${env.nodeEnv})`);
      console.log(`[server] Allowed origins: ${env.clientUrls.join(', ')}`);
    });

    const shutdown = (signal) => {
      console.log(`[server] ${signal} received, shutting down`);
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    console.error('[server] Failed to start:', err.message);
    process.exit(1);
  }
}

start();
