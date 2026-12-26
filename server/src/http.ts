import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { badInput, ApiError } from './errors.ts';
import { one, run } from './db.ts';
import { blind, tokenHash } from './crypto.ts';
import { clean } from './text.ts';

export type Me = {
  id: string; sid: string; role: 'member' | 'moderator'; status: 'active' | 'limited';
  phoneHash: Buffer; adminUntil: Date | null;
};
declare module 'fastify' {
  interface FastifyRequest { me: Me }
}

export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const r = schema.safeParse(data ?? {});
  if (r.success) return r.data;
  const custom = r.error.issues.find((i) => /[آ-ی]/.test(i.message));
  throw badInput(custom?.message ?? 'اطلاعات واردشده درست نیست.');
}

export const uuid = z.uuid();
export const idParam = (req: FastifyRequest) => parse(z.object({ id: uuid }), req.params).id;
/** User-written text: control characters stripped first, so length limits apply to what is stored. */
export const textField = (max: number, min = 0) =>
  z.string().max(max * 4).transform(clean).pipe(
    z.string().min(min, 'این بخش خالی است.').max(max, `حداکثر ${max.toLocaleString('fa-IR')} نویسه مجاز است.`));

export const ipHash = (req: FastifyRequest) => blind('ip', req.ip);

const unauthorized = () => new ApiError(401, 'unauthorized', 'لطفاً دوباره وارد شوید.');

export async function authenticate(token: string): Promise<Me | null> {
  if (!token || token.length > 100) return null;
  const r = await one(
    `select u.id, s.id sid, u.role, u.status, u.phone_hash, s.admin_until, u.last_active_at < now() - interval '5 minutes' stale
     from sessions s join users u on u.id = s.user_id
     where s.access_hash = $1 and s.access_expires > now() and s.expires_at > now() and u.status <> 'banned'`,
    [tokenHash(token)]);
  if (!r) return null;
  if (r.stale) await run('update users set last_active_at = now() where id = $1', [r.id]);
  return { id: r.id, sid: r.sid, role: r.role, status: r.status, phoneHash: r.phone_hash, adminUntil: r.admin_until };
}

/** Runs in onRequest: an unauthenticated upload is refused before its body is read. */
export async function requireUser(req: FastifyRequest) {
  const h = req.headers.authorization;
  const me = h?.startsWith('Bearer ') ? await authenticate(h.slice(7)) : null;
  if (!me) throw unauthorized();
  req.me = me;
}

export async function requireAdmin(req: FastifyRequest) {
  await requireUser(req);
  // 404 rather than 403: members learn nothing about which admin routes exist.
  if (req.me.role !== 'moderator') throw new ApiError(404, 'not_found', 'پیدا نشد.');
  if (!req.me.adminUntil || req.me.adminUntil < new Date()) {
    throw new ApiError(403, 'totp_required', 'کد تأیید دومرحله‌ای لازم است.');
  }
}

/** Per-user limit on top of the global per-IP one (mobile carriers put many users behind one IP). */
export const perUser = (max: number, timeWindow: string) => ({
  config: { rateLimit: { max, timeWindow, hook: 'preHandler' as const, keyGenerator: (r: FastifyRequest) => r.me.id } },
});
