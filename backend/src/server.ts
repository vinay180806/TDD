import { createApp } from './app';
import { loadConfig } from './config';
import { connectMongo } from './db/mongo';
import { createServices } from './container';
import { loadDotEnv } from './loadEnv';

/** Process entry point: connect to MongoDB, ensure an admin exists, start HTTP. */
async function main() {
  loadDotEnv();
  const config = loadConfig();
  const db = await connectMongo(config.mongoUri);
  const deps = { db, jwtSecret: config.jwtSecret, jwtExpiresIn: config.jwtExpiresIn };

  await createServices(deps).authService.ensureAdmin(config.admin);
  const app = createApp({ ...deps, corsOrigin: config.corsOrigin });

  const server = app.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port} (admin: ${config.admin.email})`);
  });

  const shutdown = async () => {
    server.close();
    await db.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
