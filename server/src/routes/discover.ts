import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { citiesWithin } from '../catalog.ts';
import { config } from '../config.ts';
import { open, seal } from '../crypto.ts';
import { lock, one, rows, run, tx } from '../db.ts';
import { ApiError, badInput, notFound } from '../errors.ts';
import { parse, perUser, requireUser, textField, uuid } from '../http.ts';
import { cards, FROM_VIEWER, VISIBLE } from '../people.ts';
import { publish } from '../realtime.ts';
import { scan } from '../text.ts';

const NEAR_KM = 200;
/** A pass is forgotten after a month: people change, and small cities run out quickly. */
const NOT_SWIPED = `not exists (select 1 from swipes s where s.from_id = $1 and s.to_id = tu.id
  and (s.kind = 'like' or s.created_at > now() - interval '30 days'))`;

const likesToday = async (id: string, db?: any) => (await one(
  `select count(*) n from swipes where from_id = $1 and kind = 'like' and created_at > now() - interval '24 hours'`, [id], db)).n as number;

export async function discoverRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireUser);

  app.get('/discover', perUser(60, '1 minute'), async (req) => {
    const p = await one('select * from profiles where user_id = $1', [req.me.id]);
    if (!p) throw new ApiError(409, 'no_profile', 'اول پروفایلتان را کامل کنید.');
    const left = Math.max(0, config.limits.likesPerDay - await likesToday(req.me.id));
    if (p.hidden) return { people: [], likesLeft: left, reason: 'hidden' };
    const cities = p.pref_scope === 'city' ? [p.city] : p.pref_scope === 'near' ? citiesWithin(p.city, NEAR_KM) : null;
    // Age and "seeking" are checked both ways: nobody appears to someone outside their own preferences.
    const pool = await rows(
      `select tu.id, tp.interests, tp.intent, tp.city, tp.verified_at is not null verified, tp.prompts, tp.bio,
         extract(epoch from now() - tu.last_active_at) / 86400 idle_days,
         exists (select 1 from swipes l where l.from_id = tu.id and l.to_id = $1 and l.kind = 'like') likes_me
       ${FROM_VIEWER}
       where ${VISIBLE} and ${NOT_SWIPED}
         and extract(year from age(tp.birth_date)) between vp.pref_age_min and vp.pref_age_max
         and extract(year from age(vp.birth_date)) between tp.pref_age_min and tp.pref_age_max
         and ($2::text[] is null or tp.city = any($2))
         and (cardinality(vp.pref_intents) = 0 or tp.intent = any(vp.pref_intents))
         and (not vp.pref_verified or tp.verified_at is not null)
       order by tu.last_active_at desc limit 300`, [req.me.id, cities]);
    const scored = pool.map((c) => {
      const shared = c.interests.filter((i: string) => p.interests.includes(i));
      const score = shared.length * 3 + (c.intent === p.intent ? 8 : 0) + (c.city === p.city ? 5 : 0)
        + (c.verified ? 4 : 0) + (c.likes_me ? 6 : 0) + Math.min(3, c.prompts.length) + (c.bio ? 1 : 0)
        - Math.min(10, Number(c.idle_days) / 2) + Math.random() * 3;
      return { id: c.id, score, shared, sameIntent: c.intent === p.intent, sameCity: c.city === p.city };
    }).sort((a, b) => b.score - a.score).slice(0, 20);
    const byId = await cards(scored.map((s) => s.id), { reveal: false });
    return {
      likesLeft: left,
      people: scored.map((s) => ({ ...byId.get(s.id)!, shared: s.shared, sameIntent: s.sameIntent, sameCity: s.sameCity })),
    };
  });

  app.post('/swipes', perUser(120, '1 minute'), async (req) => {
    const b = parse(z.object({
      userId: uuid, kind: z.enum(['like', 'pass']), note: textField(200).optional(),
      target: z.string().max(40).regex(/^(photo|bio|prompt:[a-z]+)$/).optional(),
    }), req.body);
    if (b.note && scan(b.note).length) throw badInput('در یادداشت اول شماره، لینک، حرف پول یا توهین ننویسید.');
    const [x, y] = [req.me.id, b.userId].sort() as [string, string];
    return tx(async (c) => {
      await lock(`swipes:${req.me.id}`, c);
      // Both directions of a pair share this lock, so two simultaneous likes always see each other.
      await lock(`pair:${x}:${y}`, c);
      if (!await one(`select 1 ${FROM_VIEWER} where ${VISIBLE} and tu.id = $2`, [req.me.id, b.userId], c)) throw notFound();
      const prev = await one('select kind from swipes where from_id = $1 and to_id = $2', [req.me.id, b.userId], c);
      if (prev?.kind === 'like') return { match: null, likesLeft: Math.max(0, config.limits.likesPerDay - await likesToday(req.me.id, c)) };
      if (b.kind === 'like' && await likesToday(req.me.id, c) >= config.limits.likesPerDay) {
        throw new ApiError(429, 'like_limit', 'پسندهای امروزتان تمام شد. فردا دوباره سر بزنید.');
      }
      await run(
        `insert into swipes (from_id, to_id, kind, note_enc, target) values ($1,$2,$3,$4,$5)
         on conflict (from_id, to_id) do update set kind = excluded.kind, note_enc = excluded.note_enc, target = excluded.target, created_at = now()`,
        [req.me.id, b.userId, b.kind, b.kind === 'like' && b.note ? seal(b.note, `note:${req.me.id}`) : null, b.target ?? null], c);
      let match: { id: string } | null = null;
      if (b.kind === 'like') {
        const mutual = await one(`select note_enc from swipes where from_id = $1 and to_id = $2 and kind = 'like'`, [b.userId, req.me.id], c);
        if (mutual) {
          match = (await one('insert into matches (user_a, user_b) values ($1,$2) on conflict do nothing returning id', [x, y], c)) ?? null;
          if (match) {
            // Notes sent with the likes become the first messages, oldest first.
            const notes = [[b.userId, mutual.note_enc && open(mutual.note_enc, `note:${b.userId}`)], [req.me.id, b.note]];
            for (const [from, note] of notes) if (note) {
              await run('insert into messages (match_id, sender_id, client_id, body_enc) values ($1,$2,gen_random_uuid(),$3)',
                [match.id, from, seal(note, `msg:${match.id}:${from}`)], c);
            }
            await publish([req.me.id, b.userId], { type: 'match', matchId: match.id }, c);
          }
        } else await publish([b.userId], { type: 'like' }, c);
      }
      return { match, likesLeft: Math.max(0, config.limits.likesPerDay - await likesToday(req.me.id, c)) };
    });
  });

  app.post('/swipes/undo', perUser(30, '1 hour'), async (req) => {
    const r = await one(
      `delete from swipes where from_id = $1 and kind = 'pass' and created_at > now() - interval '10 minutes'
         and to_id = (select to_id from swipes where from_id = $1 order by created_at desc limit 1) returning to_id`, [req.me.id]);
    if (!r) throw new ApiError(409, 'nothing', 'چیزی برای برگرداندن نیست.');
    const card = (await cards([r.to_id], { reveal: false })).get(r.to_id);
    const visible = await one(`select 1 ${FROM_VIEWER} where ${VISIBLE} and tu.id = $2`, [req.me.id, r.to_id]);
    return { person: visible ? { ...card, shared: [], sameIntent: false, sameCity: false } : null };
  });

  app.get('/likes', async (req) => {
    const list = await rows(
      `select tu.id, l.note_enc, l.target ${FROM_VIEWER} join swipes l on l.from_id = tu.id and l.to_id = $1 and l.kind = 'like'
       where ${VISIBLE} and ${NOT_SWIPED} order by l.created_at desc limit 100`, [req.me.id]);
    const byId = await cards(list.map((l) => l.id), { reveal: false });
    return list.map((l) => ({ ...byId.get(l.id)!, note: l.note_enc && open(l.note_enc, `note:${l.id}`), target: l.target }));
  });
}
