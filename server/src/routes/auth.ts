import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { config } from '../config.ts';
import { blind, newOtp, newToken, safeEqual, seal, tokenHash } from '../crypto.ts';
import { lock, one, rows, run, tx, type Db } from '../db.ts';
import { ApiError, notFound } from '../errors.ts';
import { idParam, ipHash, parse, requireUser, textField } from '../http.ts';
import { publish } from '../realtime.ts';
import { sendCode } from '../sms.ts';
import { normalize, parsePhone } from '../text.ts';

const COOLDOWN_S = 60, CODE_TTL_MIN = 3, MAX_ATTEMPTS = 5, PER_PHONE_HOUR = 5, PER_IP_HOUR = 30;

const phoneField = z.string().max(40).transform((v, ctx) => {
  const p = parsePhone(v);
  if (!p) { ctx.addIssue({ code: 'custom', message: 'شماره‌ی موبایل درست نیست.' }); return z.NEVER; }
  return p;
});
const tooMany = () => new ApiError(429, 'too_many', 'تعداد درخواست‌ها زیاد بود. کمی بعد دوباره امتحان کنید.');
const banned = () => new ApiError(403, 'banned', 'این حساب به‌دلیل نقض قوانین بسته شده است.');

async function issue(userId: string, device: string, db: Db) {
  const accessToken = newToken(), refreshToken = newToken();
  await run(
    `insert into sessions (user_id, device, access_hash, access_expires, refresh_hash, expires_at)
     values ($1,$2,$3, now() + interval '30 minutes', $4, now() + interval '60 days')`,
    [userId, device, tokenHash(accessToken), tokenHash(refreshToken)], db);
  return { accessToken, refreshToken };
}

export async function authRoutes(app: FastifyInstance) {
  app.post('/auth/code', async (req) => {
    const { phone } = parse(z.object({ phone: phoneField }), req.body);
    const ph = blind('phone', phone), ip = ipHash(req);
    const code = newOtp();
    await tx(async (c) => {
      // One lock for all sends: the limits below are counts, so concurrent requests must not race past them.
      await lock('otp-send', c);
      const n = await one(
        `select count(*) filter (where phone_hash = $1) phone, count(*) filter (where ip_hash = $2) ip, count(*) total,
           60 - extract(epoch from now() - max(at) filter (where phone_hash = $1)) wait
         from otp_sends where at > now() - interval '1 hour'`, [ph, ip], c);
      if (n.wait > 0) throw new ApiError(429, 'cooldown', 'کد قبلی تازه فرستاده شده. کمی صبر کنید.');
      if (n.phone >= PER_PHONE_HOUR || n.ip >= PER_IP_HOUR || n.total >= config.limits.smsPerHour) throw tooMany();
      await run('insert into otp_sends (phone_hash, ip_hash) values ($1,$2)', [ph, ip], c);
      await run(
        `insert into otps (phone_hash, code_hash, expires_at) values ($1,$2, now() + make_interval(mins => $3))
         on conflict (phone_hash) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0`,
        [ph, blind('otp', phone + code), CODE_TTL_MIN], c);
    });
    try {
      await sendCode(phone, code);
    } catch (e) {
      req.log.error(e, 'sms failed');
      throw new ApiError(502, 'sms_failed', 'پیامک فرستاده نشد. چند لحظه بعد دوباره امتحان کنید.');
    }
    // Same answer for new, existing and banned numbers: this endpoint must not reveal who is a member.
    return { retryAfter: COOLDOWN_S };
  });

  app.post('/auth/verify', async (req) => {
    const b = parse(z.object({
      phone: phoneField,
      code: z.string().max(20).transform(normalize).pipe(z.string().regex(/^\d{6}$/, 'کد باید ۶ رقم باشد.')),
      device: textField(60).default(''),
    }), req.body);
    const ph = blind('phone', b.phone);
    // The attempt is counted and committed before the code is compared, so parallel guesses cannot share one.
    const otp = await one(
      `update otps set attempts = attempts + 1 where phone_hash = $1 and expires_at > now() and attempts < $2 returning code_hash`,
      [ph, MAX_ATTEMPTS]);
    if (!otp || !safeEqual(otp.code_hash, blind('otp', b.phone + b.code))) {
      throw new ApiError(400, 'bad_code', 'کد درست نیست یا منقضی شده است.');
    }
    return tx(async (c) => {
      // Single use, even if two correct requests arrive together.
      if (!await run('delete from otps where phone_hash = $1 and code_hash = $2', [ph, otp.code_hash], c)) {
        throw new ApiError(400, 'bad_code', 'کد درست نیست یا منقضی شده است.');
      }
      if (await one('select 1 from banned_phones where phone_hash = $1', [ph], c)) throw banned();
      const user = await one(
        `insert into users (phone_enc, phone_hash) values ($1,$2)
         on conflict (phone_hash) do update set last_active_at = now() returning id`,
        [seal(b.phone, 'phone'), ph], c);
      return issue(user.id, b.device, c);
    });
  });

  app.post('/auth/refresh', async (req) => {
    const { refreshToken } = parse(z.object({ refreshToken: z.string().max(100) }), req.body);
    const h = tokenHash(refreshToken);
    const result = await tx(async (c) => {
      const s = await one(
        `select s.id, s.user_id, s.refresh_hash = $1 current, s.rotated_at > now() - interval '60 seconds' recent
         from sessions s join users u on u.id = s.user_id
         where (s.refresh_hash = $1 or s.prev_refresh = $1) and s.expires_at > now() and u.status <> 'banned' for update of s`, [h], c);
      if (!s) return null;
      if (!s.current && !s.recent) {
        // An already-used token came back: either it or its successor was stolen. End the session.
        // (Within a minute it is far more likely that our reply was lost on a bad connection.)
        await run('delete from sessions where id = $1', [s.id], c);
        await publish([s.user_id], { type: 'revoked', sid: s.id }, c);
        return null;
      }
      const accessToken = newToken(), next = newToken();
      await run(
        `update sessions set access_hash = $2, access_expires = now() + interval '30 minutes',
           prev_refresh = $4, refresh_hash = $3, rotated_at = now(), expires_at = now() + interval '60 days' where id = $1`,
        [s.id, tokenHash(accessToken), tokenHash(next), h], c);
      return { accessToken, refreshToken: next };
    });
    if (!result) throw new ApiError(401, 'unauthorized', 'لطفاً دوباره وارد شوید.');
    return result;
  });

  app.register(async (a) => {
    a.addHook('onRequest', requireUser);
    a.post('/auth/logout', async (req) => {
      await run('delete from sessions where id = $1', [req.me.sid]);
      await publish([req.me.id], { type: 'revoked', sid: req.me.sid });
      return {};
    });
    a.get('/me/sessions', async (req) => (await rows(
      'select id, device, created_at, rotated_at from sessions where user_id = $1 and expires_at > now() order by rotated_at desc', [req.me.id]))
      .map((s) => ({ id: s.id, device: s.device, createdAt: s.created_at, lastUsedAt: s.rotated_at, current: s.id === req.me.sid })));
    a.delete('/me/sessions/:id', async (req) => {
      const id = idParam(req);
      if (!await run('delete from sessions where id = $1 and user_id = $2', [id, req.me.id])) throw notFound();
      await publish([req.me.id], { type: 'revoked', sid: id });
      return {};
    });
  });
}
export { phoneField };
