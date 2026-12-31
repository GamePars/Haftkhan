import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import type { Config } from './config.js';

export interface Db {
  query<R extends Record<string, unknown> = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
  /** run fn in a transaction (pg: real transaction; pglite: serialised, no nesting) */
  /** execute a multi-statement SQL script (migrations) */
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
  kind: 'pg' | 'pglite';
}

class PgDb implements Db {
  kind = 'pg' as const;
  constructor(private pool: pg.Pool) {}
  async query<R extends Record<string, unknown> = Record<string, unknown>>(text: string, params?: unknown[]) {
    const r = await this.pool.query(text, params as unknown[]);
    return { rows: r.rows as R[], rowCount: r.rowCount };
  }
  async transaction<T>(fn: (tx: Db) => Promise<T>) {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const tx: Db = {
        kind: 'pg',
        query: async (t: string, p?: unknown[]) => { const r = await client.query(t, p as unknown[]); return { rows: r.rows, rowCount: r.rowCount }; },
        transaction: async (f2) => f2(tx),
        close: async () => {},
        exec: async (sql: string) => { await client.query(sql); },
      };
      const out = await fn(tx);
      await client.query('COMMIT');
      return out;
    } catch (e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
  }
  async close() { await this.pool.end(); }
  async exec(sql: string) { const c = await this.pool.connect(); try { await c.query(sql); } finally { c.release(); } }
}

class PgliteDb implements Db {
  kind = 'pglite' as const;
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private db: PGlite) {}
  private async serial<R>(fn: () => Promise<R>): Promise<R> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => {});
    return run as Promise<R>;
  }
  private async raw<R extends Record<string, unknown> = Record<string, unknown>>(text: string, params?: unknown[]) {
    const r = await this.db.query(text, params as unknown[]);
    return { rows: r.rows as R[], rowCount: r.affectedRows ?? r.rows.length };
  }
  async query<R extends Record<string, unknown> = Record<string, unknown>>(text: string, params?: unknown[]) { return this.serial(() => this.raw<R>(text, params)); }
  async transaction<T>(fn: (tx: Db) => Promise<T>) {
    // PGlite is single-connection: serialise the whole transaction and run its statements on the raw connection
    return this.serial(async () => {
      await this.db.query('BEGIN');
      const tx: Db = { kind: 'pglite', query: (t, p) => this.raw(t as string, p as unknown[]), transaction: async (f2) => f2(tx), close: async () => {}, exec: async (sql: string) => { await this.db.exec(sql); } };
      try { const out = await fn(tx); await this.db.query('COMMIT'); return out; }
      catch (e) { await this.db.query('ROLLBACK'); throw e; }
    });
  }
  async close() { await this.db.close(); }
  async exec(sql: string) { await this.serial(() => this.db.exec(sql)); }
}

export async function createDb(cfg: Config): Promise<Db> {
  if (cfg.DB_DRIVER === 'pg') {
    if (!cfg.DATABASE_URL) throw new Error('DATABASE_URL is required when DB_DRIVER=pg');
    const pool = new pg.Pool({ connectionString: cfg.DATABASE_URL, max: 10, idleTimeoutMillis: 30_000, ssl: cfg.DATABASE_URL.includes('sslmode=require') ? { rejectUnauthorized: false } : undefined });
    return new PgDb(pool);
  }
  const dir = cfg.NODE_ENV === 'test' ? 'memory://' : cfg.PGLITE_DIR;
  const db = new PGlite(dir);
  return new PgliteDb(db);
}

/** Apply SQL migrations in ./migrations in lexical order, exactly once. */
export async function migrate(db: Db) {
  await db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
  const here = dirname(fileURLToPath(import.meta.url));
  const dir = join(here, '..', 'migrations');
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    const applied = await db.query<{ name: string }>('SELECT name FROM schema_migrations WHERE name = $1', [f]);
    if (applied.rows.length) continue;
    const sql = readFileSync(join(dir, f), 'utf8');
    try {
      await db.transaction(async (tx) => {
        // pgcrypto may be unavailable on some engines; the schema only needs gen_random_uuid() (built-in since PG13)
        await tx.exec(sql.replace('CREATE EXTENSION IF NOT EXISTS pgcrypto;', ''));
        await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
      });
    } catch (e) {
      // retry without the extension line in case the replace missed
      throw new Error(`migration ${f} failed: ${(e as Error).message}`);
    }
  }
}
