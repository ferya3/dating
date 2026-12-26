import {
  createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual,
} from 'node:crypto';
import { config } from './config.ts';

/** AES-256-GCM. `context` is authenticated, so a ciphertext copied to another row fails to open. */
export function sealBytes(plain: Buffer, context: string): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', config.dataKey, iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
export function openBytes(sealed: Buffer, context: string): Buffer {
  const d = createDecipheriv('aes-256-gcm', config.dataKey, sealed.subarray(0, 12), { authTagLength: 16 });
  d.setAAD(Buffer.from(context));
  d.setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([d.update(sealed.subarray(28)), d.final()]);
}
export const seal = (plain: string, context: string) => sealBytes(Buffer.from(plain, 'utf8'), context);
export const open = (sealed: Buffer, context: string) => openBytes(sealed, context).toString('utf8');

/** Keyed hash for low-entropy values (phones, IPs, codes): useless without the key. */
export const blind = (kind: string, value: string): Buffer =>
  createHmac('sha256', config.hashKey).update(`${kind}:${value}`).digest();

/** Plain hash for high-entropy random tokens. */
export const tokenHash = (token: string): Buffer => createHash('sha256').update(token).digest();
export const newToken = () => randomBytes(32).toString('base64url');
export const newOtp = () => randomInt(0, 1_000_000).toString().padStart(6, '0');

export const safeEqual = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export function signPhoto(id: string, variant: 'full' | 'blur', nowMs = Date.now()): string {
  // Expiry is rounded to the hour so the same photo keeps the same URL and stays cacheable.
  const exp = Math.floor(nowMs / 3_600_000) * 3600 + 7200;
  return `/photos/${id}?v=${variant}&e=${exp}&s=${photoSig(id, variant, exp)}`;
}

const photoSig = (id: string, variant: string, exp: number) =>
  createHmac('sha256', config.urlKey).update(`${id}|${variant}|${exp}`).digest('base64url');

export function checkPhotoSig(id: string, variant: string, exp: number, sig: string): boolean {
  if (!(exp * 1000 > Date.now())) return false;
  return safeEqual(Buffer.from(sig), Buffer.from(photoSig(id, variant, exp)));
}

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function newTotpSecret(): string {
  return [...randomBytes(32)].map((b) => B32[b & 31]).join('');
}

export function totpAt(secret: string, step: number): string {
  let bits = '';
  for (const ch of secret) bits += B32.indexOf(ch).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', key).update(msg).digest();
  const o = h[19]! & 15;
  return ((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}

export const totpStep = (nowMs = Date.now()) => Math.floor(nowMs / 30_000);

/** Returns the matching time step (so the caller can refuse replays) or null. */
export function checkTotp(secret: string, code: string): number | null {
  const now = totpStep();
  for (const step of [now, now - 1, now + 1]) {
    if (safeEqual(Buffer.from(totpAt(secret, step)), Buffer.from(code))) return step;
  }
  return null;
}
