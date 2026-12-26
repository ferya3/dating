import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Must run before anything imports config.ts, hence the dynamic imports below.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://anar:anar@localhost:5432/anar_test';
process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), 'anar-test-'));
process.env.PHOTO_REVIEW = 'manual';
process.env.LIKES_PER_DAY = '5';
if (!/test/.test(new URL(process.env.DATABASE_URL).pathname)) throw new Error('tests wipe the database; its name must contain "test"');

export const { buildApp, cleanup } = await import('../src/app.ts');
export const db = await import('../src/db.ts');
export const crypto = await import('../src/crypto.ts');
export const { devOutbox } = await import('../src/sms.ts');
const { default: sharp } = await import('sharp');

export async function start() {
  await db.run('drop schema public cascade');
  await db.run('create schema public');
  const app = await buildApp();
  return { app, stop: async () => { await app.close(); await db.pool.end(); rmSync(process.env.UPLOAD_DIR!, { recursive: true }); } };
}
type App = Awaited<ReturnType<typeof buildApp>>;

export class User {
  app: App; phone: string; token = ''; refresh = ''; id = '';
  constructor(app: App, phone: string) { this.app = app; this.phone = phone; }
  async call(method: string, url: string, body?: unknown, headers: Record<string, string> = {}) {
    const r = await this.app.inject({
      method: method as 'GET', url, payload: body as object,
      headers: { ...(this.token && { authorization: `Bearer ${this.token}` }), ...headers },
    });
    const json = r.headers['content-type']?.toString().includes('json');
    return { status: r.statusCode, body: json ? r.json() : r.rawPayload, headers: r.headers } as { status: number; body: any; headers: any };
  }
  async login() {
    // Tests log in more often than the SMS limits allow.
    await db.run('delete from otp_sends');
    await this.call('POST', '/auth/code', { phone: this.phone });
    const r = await this.call('POST', '/auth/verify', { phone: this.phone, code: devOutbox.get(this.phone), device: 'test' });
    if (r.status === 200) { this.token = r.body.accessToken; this.refresh = r.body.refreshToken; }
    return r;
  }
}

let n = 0;
export const newPhone = () => `+98912${String(1_000_000 + n++).slice(-7)}`;
export const jpeg = () => sharp({ create: { width: 600, height: 800, channels: 3, background: '#a3123f' } })
  .jpeg().withExif({ IFD0: { Model: 'SECRET-PHONE' }, IFD3: { GPSLatitude: '35/1 41/1 0/1' } }).toBuffer();

export async function member(app: App, over: Record<string, unknown> = {}, patch?: Record<string, unknown>) {
  const u = new User(app, newPhone());
  await u.login();
  const r = await u.call('POST', '/me/profile', {
    name: 'آزمون', gender: 'woman', seeking: 'men', birth_date: '1996-05-05', intent: 'serious', city: 'tehran', ...over });
  if (r.status !== 200) throw new Error(JSON.stringify(r.body));
  u.id = (await u.call('GET', '/me')).body.id;
  const p = await u.call('POST', '/me/photos', await jpeg(), { 'content-type': 'image/jpeg' });
  if (p.status !== 200) throw new Error(JSON.stringify(p.body));
  await db.run(`update photos set status = 'approved' where user_id = $1`, [u.id]);
  if (patch) await u.call('PATCH', '/me/profile', patch);
  return u;
}
export const man = { gender: 'man', seeking: 'women' };
export const like = (a: User, b: User, note?: string) => a.call('POST', '/swipes', { userId: b.id, kind: 'like', note });
export async function matched(app: App) {
  const a = await member(app), b = await member(app, man);
  await like(a, b);
  const m = (await like(b, a)).body.match.id as string;
  return { a, b, m };
}
export const say = (u: User, m: string, body: string, extra = {}) =>
  u.call('POST', `/matches/${m}/messages`, { clientId: globalThis.crypto.randomUUID(), body, ...extra });
export const sees = async (a: User, b: User) => (await a.call('GET', '/discover')).body.people.some((p: any) => p.id === b.id) as boolean;
