import type { FastifyInstance } from 'fastify';
import { randomInt, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { catalog, ids } from '../catalog.ts';
import { config } from '../config.ts';
import { blind, open, signPhoto } from '../crypto.ts';
import { audit, lock, one, rows, run, tx } from '../db.ts';
import { ApiError, badInput, notFound } from '../errors.ts';
import { idParam, parse, perUser, requireUser, textField, uuid } from '../http.ts';
import { cards } from '../people.ts';
import { deletePhotoFiles, deleteSelfie, savePhoto, saveSelfie } from '../photos.ts';
import { publish } from '../realtime.ts';
import { ageOf, scan, validDate } from '../text.ts';
import { phoneField } from './auth.ts';

const editable = {
  name: textField(30, 2), intent: z.enum(ids(catalog.intents)), city: z.enum(ids(catalog.cities)),
  seeking: z.enum(ids(catalog.seeking)), bio: textField(500), job: textField(60),
  height: z.number().int().min(120).max(230).nullable(),
  education: z.enum(ids(catalog.education)).nullable(), smoking: z.enum(ids(catalog.smoking)).nullable(),
  marital: z.enum(ids(catalog.marital)).nullable(), children: z.enum(ids(catalog.children)).nullable(),
  interests: z.array(z.enum(ids(catalog.interests))).max(10, 'حداکثر ۱۰ علاقه‌مندی انتخاب کنید.'),
  prompts: z.array(z.object({ id: z.enum(ids(catalog.prompts)), answer: textField(200, 1) })).max(3),
  hidden: z.boolean(), incognito: z.boolean(), private_photos: z.boolean(), show_active: z.boolean(), read_receipts: z.boolean(),
  pref_age_min: z.number().int().min(18).max(99), pref_age_max: z.number().int().min(18).max(99),
  pref_scope: z.enum(['city', 'near', 'country']), pref_intents: z.array(z.enum(ids(catalog.intents))),
  pref_verified: z.boolean(),
};
const patchSchema = z.strictObject(editable).partial();
const createSchema = z.strictObject({
  name: editable.name, intent: editable.intent, city: editable.city, seeking: editable.seeking,
  gender: z.enum(ids(catalog.genders)),
  birth_date: z.string().refine(validDate, 'تاریخ تولد درست نیست.'),
  interests: editable.interests.default([]), prompts: editable.prompts.default([]), bio: editable.bio.default(''),
});

/** Contact details in public text are the usual first step of scams, and expose the member who posts them. */
function checkPublicText(p: { name?: string; bio?: string; job?: string; prompts?: { id: string; answer: string }[] }) {
  for (const t of [p.name, p.bio, p.job, ...(p.prompts ?? []).map((x) => x.answer)]) {
    const f = t ? scan(t) : [];
    if (f.includes('abuse')) throw badInput('این متن شامل واژه‌ی توهین‌آمیز است.');
    if (f.includes('contact') || f.includes('link')) {
      throw badInput('برای امنیت خودتان، شماره، آی‌دی و لینک را در پروفایل ننویسید.');
    }
  }
  if (p.prompts && new Set(p.prompts.map((x) => x.id)).size !== p.prompts.length) throw badInput('هر پرسش را یک بار جواب دهید.');
}

const image = (body: unknown): Buffer => {
  if (!Buffer.isBuffer(body) || !body.length) throw badInput('عکسی دریافت نشد.');
  return body;
};
const upload = { bodyLimit: 12 * 1024 * 1024, ...perUser(30, '1 hour') };

export async function meRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireUser);

  app.get('/me', async (req) => {
    const p = await one('select * from profiles where user_id = $1', [req.me.id]);
    const u = await one('select phone_enc, warnings from users where id = $1', [req.me.id]);
    const photos = await rows('select id, status from photos where user_id = $1 order by position, created_at', [req.me.id]);
    const v = await one('select submitted from verifications where user_id = $1', [req.me.id]);
    return {
      id: req.me.id, status: req.me.status, phone: open(u.phone_enc, 'phone'), warnings: u.warnings,
      profile: p ? { ...p, user_id: undefined, verified_at: undefined, age: ageOf(p.birth_date) } : null,
      verification: p?.verified_at ? 'verified' : v?.submitted ? 'pending' : 'none',
      photos: photos.map((x) => ({ id: x.id, status: x.status, url: signPhoto(x.id, 'full') })),
    };
  });

  app.post('/me/profile', async (req) => {
    const b = parse(createSchema, req.body);
    checkPublicText(b);
    const u = await one('select underage_until from users where id = $1', [req.me.id]);
    const today = new Date().toISOString().slice(0, 10);
    const underage = () => new ApiError(403, 'underage', 'انار فقط برای افراد ۱۸ سال به بالا است.');
    // Remembered, so that trying again with an older birth date does not work.
    if (u.underage_until && u.underage_until > today) throw underage();
    const age = ageOf(b.birth_date);
    if (age < 0 || age > 100) throw badInput('تاریخ تولد درست نیست.');
    if (age < 18) {
      const [y, rest] = [Number(b.birth_date.slice(0, 4)), b.birth_date.slice(4)];
      await run(`update users set underage_until = to_date($2, 'YYYY-MM-DD') where id = $1`,
        [req.me.id, `${y + 18}${rest === '-02-29' ? '-03-01' : rest}`]);
      throw underage();
    }
    const n = await run(
      `insert into profiles (user_id, name, birth_date, gender, seeking, intent, city, bio, interests, prompts, pref_age_min, pref_age_max)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) on conflict do nothing`,
      [req.me.id, b.name, b.birth_date, b.gender, b.seeking, b.intent, b.city, b.bio, [...new Set(b.interests)],
        JSON.stringify(b.prompts), Math.max(18, age - 8), Math.min(99, age + 8)]);
    if (!n) throw new ApiError(409, 'exists', 'پروفایل قبلاً ساخته شده است.');
    return {};
  });

  // Gender and birth date are not editable: changing them is how banned-looking profiles are recycled.
  app.patch('/me/profile', async (req) => {
    const b = parse(patchSchema, req.body);
    checkPublicText(b);
    if (b.interests) b.interests = [...new Set(b.interests)];
    // Column names come from the strict schema above, never from the request.
    const keys = (Object.keys(b) as (keyof typeof b)[]).filter((k) => b[k] !== undefined);
    if (!keys.length) return {};
    const n = await run(
      `update profiles set ${keys.map((k, i) => `${k} = $${i + 2}`).join(', ')} where user_id = $1`,
      [req.me.id, ...keys.map((k) => (k === 'prompts' ? JSON.stringify(b[k]) : b[k]))]);
    if (!n) throw notFound();
    await run('update profiles set pref_age_min = pref_age_max, pref_age_max = pref_age_min where user_id = $1 and pref_age_min > pref_age_max', [req.me.id]);
    return {};
  });

  app.get('/me/preview', async (req) => {
    const c = (await cards([req.me.id], { reveal: false })).get(req.me.id);
    if (!c) throw notFound();
    return c;
  });

  app.post('/me/photos', upload, async (req) => {
    const id = randomUUID();
    const body = image(req.body);
    if ((await one('select count(*) n from photos where user_id = $1', [req.me.id])).n >= config.limits.photos) {
      throw badInput('حداکثر ۶ عکس می‌توانید داشته باشید.');
    }
    await savePhoto(id, body);
    const status = config.photoReview === 'auto' ? 'approved' : 'pending';
    try {
      await tx(async (c) => {
        await lock(`photos:${req.me.id}`, c);
        const n = (await one('select count(*) n, coalesce(max(position), -1) + 1 next from photos where user_id = $1', [req.me.id], c));
        if (n.n >= config.limits.photos) throw badInput('حداکثر ۶ عکس می‌توانید داشته باشید.');
        await run('insert into photos (id, user_id, position, status) values ($1,$2,$3,$4)', [id, req.me.id, n.next, status], c);
        // Without a human check, a new photo could be anyone; the badge must be earned again.
        if (status === 'approved') await run('update profiles set verified_at = null where user_id = $1', [req.me.id], c);
      });
    } catch (e) { await deletePhotoFiles([id]); throw e; }
    return { id, status, url: signPhoto(id, 'full') };
  });

  app.put('/me/photos/order', async (req) => {
    const { ids: order } = parse(z.object({ ids: z.array(uuid).max(config.limits.photos) }), req.body);
    await run(`update photos p set position = o.n from unnest($2::uuid[]) with ordinality o(id, n) where p.id = o.id and p.user_id = $1`, [req.me.id, order]);
    return {};
  });

  app.delete('/me/photos/:id', async (req) => {
    const id = idParam(req);
    if (!await run('delete from photos where id = $1 and user_id = $2', [id, req.me.id])) throw notFound();
    await deletePhotoFiles([id]);
    return {};
  });

  // The pose is chosen by the server at the moment of asking, so a selfie found online will not match it.
  app.post('/me/verification', async (req) => {
    const pose = catalog.poses[randomInt(catalog.poses.length)]!;
    const v = await one(
      `insert into verifications (user_id, pose) select user_id, $2 from profiles where user_id = $1 and verified_at is null
       on conflict (user_id) do update set pose = excluded.pose, created_at = now() where not verifications.submitted returning id`, [req.me.id, pose.id]);
    if (!v) throw new ApiError(409, 'exists', 'درخواست شما قبلاً ثبت شده است.');
    return { pose: pose.label };
  });

  app.post('/me/verification/photo', upload, async (req) => {
    const v = await one(`select id from verifications where user_id = $1 and not submitted and created_at > now() - interval '10 minutes'`, [req.me.id]);
    if (!v) throw new ApiError(409, 'expired', 'مهلت این حالت تمام شد. دوباره شروع کنید.');
    await saveSelfie(v.id, image(req.body));
    await run('update verifications set submitted = true, created_at = now() where id = $1', [v.id]);
    return {};
  });

  app.get('/me/phone-blocks', async (req) =>
    (await rows(`select encode(phone_hash, 'hex') id, hint from phone_blocks where user_id = $1 order by created_at desc`, [req.me.id])));
  app.post('/me/phone-blocks', perUser(100, '1 day'), async (req) => {
    const { phone } = parse(z.object({ phone: phoneField }), req.body);
    const h = blind('phone', phone);
    if (h.equals(req.me.phoneHash)) throw badInput('این شماره‌ی خود شماست.');
    await run('insert into phone_blocks (user_id, phone_hash, hint) values ($1,$2,$3) on conflict do nothing', [req.me.id, h, phone.slice(-2)]);
    // Says nothing about whether the number belongs to a member.
    return {};
  });
  app.delete('/me/phone-blocks/:id', async (req) => {
    const { id } = parse(z.object({ id: z.string().regex(/^[0-9a-f]{64}$/) }), req.params);
    await run(`delete from phone_blocks where user_id = $1 and phone_hash = decode($2, 'hex')`, [req.me.id, id]);
    return {};
  });

  app.get('/me/export', perUser(5, '1 day'), async (req) => {
    const id = req.me.id;
    const [profile, user, likes, matches, messages, photos] = await Promise.all([
      one('select * from profiles where user_id = $1', [id]),
      one('select phone_enc, created_at, last_active_at from users where id = $1', [id]),
      rows('select kind, note_enc, created_at from swipes where from_id = $1', [id]),
      rows('select id, created_at, ended_at from matches where $1 in (user_a, user_b)', [id]),
      // Only what this member wrote: the other side's words are the other side's data.
      rows('select match_id, body_enc, created_at from messages where sender_id = $1 order by id', [id]),
      rows('select id, status, created_at from photos where user_id = $1', [id]),
    ]);
    return {
      exportedAt: new Date(), phone: open(user.phone_enc, 'phone'), createdAt: user.created_at, lastActiveAt: user.last_active_at, profile,
      photos: photos.map((p) => ({ status: p.status, createdAt: p.created_at, url: signPhoto(p.id, 'full') })),
      swipes: likes.map((s) => ({ kind: s.kind, createdAt: s.created_at, note: s.note_enc && open(s.note_enc, `note:${id}`) })),
      matches, messages: messages.map((m) => ({ matchId: m.match_id, createdAt: m.created_at, body: open(m.body_enc, `msg:${m.match_id}:${id}`) })),
    };
  });

  app.delete('/me', async (req) => {
    parse(z.object({ confirm: z.literal('حذف') }), req.body);
    await deleteUser(req.me.id);
    return {};
  });
}

export async function deleteUser(id: string) {
  const { photoIds, verification, partners } = await tx(async (c) => {
    const photoIds = (await rows('select id from photos where user_id = $1', [id], c)).map((p) => p.id);
    const verification = (await one('select id from verifications where user_id = $1', [id], c))?.id;
    const partners = await rows('select id, case when user_a = $1 then user_b else user_a end other from matches where $1 in (user_a, user_b) and ended_at is null', [id], c);
    await run('delete from users where id = $1', [id], c);
    await audit(null, 'account_deleted', '', c);
    return { photoIds, verification, partners };
  });
  await deletePhotoFiles(photoIds);
  if (verification) await deleteSelfie(verification);
  await publish([id], { type: 'revoked' });
  for (const p of partners) await publish([p.other], { type: 'unmatch', matchId: p.id });
}
