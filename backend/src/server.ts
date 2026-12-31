import { loadConfig } from './config.js';
import { createDb, migrate } from './db.js';
import { buildApp } from './http/app.js';

async function main() {
  const cfg = loadConfig();
  const db = await createDb(cfg);
  await migrate(db);
  const app = await buildApp({ db, cfg });
  const shutdown = async (sig: string) => { app.log.info({ sig }, 'shutting down'); await app.close(); await db.close(); process.exit(0); };
  process.on('SIGINT', () => shutdown('SIGINT')); process.on('SIGTERM', () => shutdown('SIGTERM'));
  await app.listen({ port: cfg.PORT, host: cfg.HOST });
  app.log.info(`هفت‌خان backend ready on ${cfg.HOST}:${cfg.PORT} (db=${db.kind}, env=${cfg.NODE_ENV})`);
}
main().catch((e) => { console.error(e); process.exit(1); });
