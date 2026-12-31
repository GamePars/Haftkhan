import { loadConfig } from '../config.js';
import { createDb, migrate } from '../db.js';
const cfg = loadConfig();
const db = await createDb(cfg);
await migrate(db);
console.log('migrations applied');
await db.close();
