import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import websocket from '@fastify/websocket';
import { z } from 'zod';
import { catalog } from './catalog.ts';
import { config, isProd } from './config.ts';
import { checkPhotoSig } from './crypto.ts';
import { migrate, one, rows, run } from './db.ts';
import { ApiError, notFound } from './errors.ts';
import { idParam, parse } from './http.ts';
import { prepareStorage, readPhoto, deleteSelfie } from './photos.ts';
import { realtime } from './realtime.ts';
import { adminRoutes } from './routes/admin.ts';
import { authRoutes } from './routes/auth.ts';
import { chatRoutes } from './routes/chat.ts';
import { discoverRoutes } from './routes/discover.ts';
import { meRoutes } from './routes/me.ts';

/** Deletes what is no longer needed. The best protection for old data is not having it. */
export async function cleanup() {
  await run(`delete from otps where expires_at < now()`);
  await run(`delete from otp_sends where at < now() - interval '1 day'`);
  await run(`delete from sessions where expires_at < now()`);
  await run(`delete from matches where ended_at < now() - interval '30 days'`);
  await run(`delete from reports where resolved_at < now() - interval '180 days'`);
  await run(`delete from audit_log where at < now() - interval '1 year'`);
  const stale = await rows(`delete from verifications where created_at < now() - interval '14 days' returning id`);
  for (const v of stale) await deleteSelfie(v.id);
}

export async function buildApp(opts: { logger?: boolean } = {}) {
  await migrate();
  await prepareStorage();

  const app = Fastify({
    trustProxy: config.trustProxy ? (_addr: string, hop: number) => hop < config.trustProxy : false,
    bodyLimit: 32 * 1024,
    // Request logs leave out query strings (photo signatures) and client addresses.
    logger: opts.logger ? { level: 'info', serializers: { req: (r) => ({ method: r.method, url: r.url?.split('?')[0] }) } } : false,
  });

  app.setErrorHandler((err: any, req, reply) => {
    if (err instanceof ApiError) return reply.code(err.status).send({ code: err.code, message: err.message });
    if (err.statusCode === 429) return reply.code(429).send({ code: 'too_many', message: 'کمی آهسته‌تر! چند لحظه بعد دوباره امتحان کنید.' });
    if (err.statusCode === 413) return reply.code(413).send({ code: 'too_large', message: 'حجم فایل زیاد است.' });
    if (err.statusCode >= 400 && err.statusCode < 500) return reply.code(err.statusCode).send({ code: 'invalid', message: 'درخواست درست نیست.' });
    req.log.error(err);
    return reply.code(500).send({ code: 'server', message: 'مشکلی از سمت ما پیش آمد. دوباره امتحان کنید.' });
  });
  app.setNotFoundHandler(() => { throw notFound(); });

  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] }, useDefaults: false },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });
  await app.register(cors, {
    origin: isProd ? config.corsOrigins : [/^http:\/\/localhost:\d+$/, ...config.corsOrigins],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], maxAge: 600,
  });
  await app.register(rateLimit, { max: 1200, timeWindow: '1 minute' });
  await app.register(websocket, { options: { maxPayload: 1024 } });
  app.addContentTypeParser(/^(image\/|application\/octet-stream)/, { parseAs: 'buffer' }, (_req, body, done) => done(null, body));

  app.get('/health', async () => { await one('select 1'); return { ok: true }; });
  app.get('/catalog', async (_req, reply) => reply.header('cache-control', 'public, max-age=3600').send(catalog));

  app.get('/photos/:id', async (req, reply) => {
    const id = idParam(req);
    const q = parse(z.object({ v: z.enum(['full', 'blur']), e: z.coerce.number().int(), s: z.string().max(60) }), req.query);
    if (!checkPhotoSig(id, q.v, q.e, q.s)) throw notFound();
    let data: Buffer;
    try { data = await readPhoto(id, q.v); } catch { throw notFound(); }
    return reply.type('image/jpeg').header('cache-control', 'private, max-age=3600').send(data);
  });

  await app.register(realtime);
  await app.register(authRoutes);
  await app.register(meRoutes);
  await app.register(discoverRoutes);
  await app.register(chatRoutes);
  await app.register(adminRoutes);
  return app;
}
