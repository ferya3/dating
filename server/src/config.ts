import { existsSync } from 'node:fs';

// Variables that are already set win over the file.
if (process.env.NODE_ENV !== 'test' && existsSync('.env')) process.loadEnvFile('.env');

const env = process.env;
export const isProd = env.NODE_ENV === 'production';

function secret(name: string): Buffer {
  const v = env[name];
  if (v) {
    const b = Buffer.from(v, 'base64');
    if (b.length < 32) throw new Error(`${name} must be at least 32 bytes, base64-encoded`);
    return b;
  }
  if (isProd) throw new Error(`${name} is required in production`);
  // Development only: a fixed value keeps the dev database readable across restarts.
  return Buffer.from(name.padEnd(32, '.')).subarray(0, 32);
}

function required(name: string, dev: string): string {
  const v = env[name];
  if (v) return v;
  if (isProd) throw new Error(`${name} is required in production`);
  return dev;
}

function oneOf<T extends string>(name: string, allowed: readonly T[], fallback: T): T {
  const v = (env[name] ?? fallback) as T;
  if (!allowed.includes(v)) throw new Error(`${name} must be one of: ${allowed.join(', ')}`);
  return v;
}

export const config = {
  port: Number(env.PORT ?? 4000),
  host: env.HOST ?? '0.0.0.0',
  databaseUrl: required('DATABASE_URL', 'postgres://anar:anar@localhost:5432/anar_dev'),
  /** Encrypts phone numbers, messages and TOTP secrets at rest. */
  dataKey: secret('DATA_KEY').subarray(0, 32),
  /** Keys the blind indexes and code hashes. Separate from dataKey so one leak is not both. */
  hashKey: secret('HASH_KEY'),
  /** Signs photo URLs. */
  urlKey: secret('URL_KEY'),
  uploadDir: env.UPLOAD_DIR ?? './data/uploads',
  corsOrigins: (env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  /** Number of reverse proxies in front of us; 0 means X-Forwarded-For is never believed. */
  trustProxy: Number(env.TRUST_PROXY_HOPS ?? 0),
  sms: oneOf('SMS_PROVIDER', ['console', 'kavenegar'] as const, 'console'),
  kavenegarKey: env.KAVENEGAR_API_KEY ?? '',
  kavenegarTemplate: env.KAVENEGAR_TEMPLATE ?? '',
  photoReview: oneOf('PHOTO_REVIEW', ['manual', 'auto'] as const, isProd ? 'manual' : 'auto'),
  limits: {
    likesPerDay: Number(env.LIKES_PER_DAY ?? 50),
    smsPerHour: Number(env.SMS_PER_HOUR ?? 500),
    photos: 6,
  },
};

if (isProd && config.sms === 'console') {
  throw new Error('SMS_PROVIDER=console prints login codes to the log and is refused in production');
}
if (config.sms === 'kavenegar' && !(config.kavenegarKey && config.kavenegarTemplate)) {
  throw new Error('KAVENEGAR_API_KEY and KAVENEGAR_TEMPLATE are required');
}
