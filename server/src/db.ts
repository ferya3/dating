import pg from 'pg';
import { readFile } from 'node:fs/promises';
import { config } from './config.ts';

// Dates are calendar values here (birthdays); parsing them to JS Date would shift them by timezone.
pg.types.setTypeParser(1082, (v) => v);
pg.types.setTypeParser(20, Number);

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 20 });
pool.on('error', (e) => console.error('idle database client failed:', e.message));

export type Db = pg.Pool | pg.PoolClient;

export async function rows<T = any>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T[]> {
  return (await db.query(sql, params)).rows as T[];
}
export async function one<T = any>(sql: string, params: unknown[] = [], db: Db = pool): Promise<T | undefined> {
  return (await rows<T>(sql, params, db))[0];
}
export async function run(sql: string, params: unknown[] = [], db: Db = pool): Promise<number> {
  return (await db.query(sql, params)).rowCount ?? 0;
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('begin');
    const r = await fn(c);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    c.release();
  }
}

/** Serialises everything using the same key until the transaction ends. */
export const lock = (key: string, db: Db) =>
  run('select pg_advisory_xact_lock(hashtextextended($1, 0))', [key], db);

export async function migrate() {
  const sql = await readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await tx(async (c) => {
    await lock('migrate', c);
    await c.query(sql);
  });
}

export const audit = (actor: string | null, action: string, subject = '', db: Db = pool) =>
  run('insert into audit_log (actor_id, action, subject) values ($1,$2,$3)', [actor, action, subject], db);
