import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { catalog, ids } from '../catalog.ts';
import { open, seal } from '../crypto.ts';
import { audit, one, rows, run, tx, type Db } from '../db.ts';
import { ApiError, badInput, notFound } from '../errors.ts';
import { idParam, parse, perUser, requireUser, textField, uuid } from '../http.ts';
import { cards } from '../people.ts';
import { publish } from '../realtime.ts';
import { scan } from '../text.ts';

/** The caller's side of a match. Someone else's match id gets the same 404 as a made-up one. */
async function myMatch(me: string, id: string, db?: Db) {
  const m = await one(
    `select m.id, m.ended_at, u.id other, u.status other_status from matches m
     join users u on u.id = case when m.user_a = $2 then m.user_b else m.user_a end
     where m.id = $1 and $2 in (m.user_a, m.user_b)`, [id, me], db);
  if (!m || m.ended_at || m.other_status === 'banned') throw notFound();
  return m as { id: string; other: string };
}

const view = (m: any, me: string, receipts: boolean) => ({
  id: m.id, clientId: m.client_id, mine: m.sender_id === me, body: open(m.body_enc, `msg:${m.match_id}:${m.sender_id}`),
  createdAt: m.created_at,
  // Warnings are for the person receiving the message.
  flags: m.sender_id === me ? [] : m.flags,
  read: m.sender_id === me ? receipts && !!m.read_at : true,
});

export async function endMatch(a: string, b: string, db: Db) {
  const [x, y] = [a, b].sort();
  const m = await one('update matches set ended_at = now() where user_a = $1 and user_b = $2 and ended_at is null returning id', [x, y], db);
  if (m) await publish([a, b], { type: 'unmatch', matchId: m.id }, db);
}

export async function chatRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireUser);

  app.get('/matches', async (req) => {
    const list = await rows(
      `select m.id, m.created_at, u.id other, l.*, (select count(*) from messages x where x.match_id = m.id and x.sender_id <> $1 and x.read_at is null) unread
       from matches m join users u on u.id = case when m.user_a = $1 then m.user_b else m.user_a end and u.status <> 'banned'
       left join lateral (select id last_id, sender_id, body_enc, created_at last_at from messages x where x.match_id = m.id order by id desc limit 1) l on true
       where $1 in (m.user_a, m.user_b) and m.ended_at is null order by coalesce(l.last_at, m.created_at) desc limit 300`, [req.me.id]);
    const byId = await cards(list.map((m) => m.other), { reveal: true });
    return list.map((m) => ({
      id: m.id, createdAt: m.created_at, unread: m.unread, person: byId.get(m.other)!,
      last: m.last_id ? { mine: m.sender_id === req.me.id, at: m.last_at, body: open(m.body_enc, `msg:${m.id}:${m.sender_id}`).slice(0, 120) } : null,
    }));
  });

  app.get('/matches/:id/messages', async (req) => {
    const m = await myMatch(req.me.id, idParam(req));
    const { before } = parse(z.object({ before: z.coerce.number().int().positive().optional() }), req.query);
    const list = await rows('select * from messages where match_id = $1 and ($2::bigint is null or id < $2) order by id desc limit 50', [m.id, before ?? null]);
    // Reciprocal: turning your own receipts off also hides other people's from you.
    const r = await one('select bool_and(read_receipts) ok from profiles where user_id = any($1)', [[req.me.id, m.other]]);
    return list.map((x) => view(x, req.me.id, r.ok));
  });

  app.post('/matches/:id/messages', perUser(60, '1 minute'), async (req) => {
    const m = await myMatch(req.me.id, idParam(req));
    const b = parse(z.object({ clientId: uuid, body: textField(2000, 1), confirmed: z.boolean().default(false) }), req.body);
    const flags = scan(b.body);
    if (!b.confirmed) {
      if (flags.includes('abuse')) throw new ApiError(409, 'confirm_abuse', 'این پیام ممکن است آزاردهنده باشد. مطمئنید که می‌خواهید بفرستید؟');
      if (flags.includes('money')) throw new ApiError(409, 'confirm_money', 'این پیام درباره‌ی پول یا اطلاعات بانکی است. به کسی که حضوری نمی‌شناسید پول یا شماره‌ی کارت نفرستید. باز هم فرستاده شود؟');
    }
    const row = await tx(async (c) => {
      // Re-checked under a row lock: a message must not slip in after the other side has blocked or left.
      if (!await one('select 1 from matches where id = $1 and ended_at is null for share', [m.id], c)) throw notFound();
      const inserted = await one(
        `insert into messages (match_id, sender_id, client_id, body_enc, flags) values ($1,$2,$3,$4,$5)
         on conflict (sender_id, client_id) do nothing returning *`,
        [m.id, req.me.id, b.clientId, seal(b.body, `msg:${m.id}:${req.me.id}`), flags], c);
      if (inserted) await publish([req.me.id, m.other], { type: 'message', matchId: m.id }, c);
      // A retry after a lost reply returns the message that was already stored.
      return inserted ?? await one('select * from messages where sender_id = $1 and client_id = $2 and match_id = $3', [req.me.id, b.clientId, m.id], c);
    });
    if (!row) throw badInput('شناسه‌ی پیام تکراری است.');
    return view(row, req.me.id, false);
  });

  app.post('/matches/:id/read', async (req) => {
    const m = await myMatch(req.me.id, idParam(req));
    const n = await run('update messages set read_at = now() where match_id = $1 and sender_id <> $2 and read_at is null', [m.id, req.me.id]);
    if (n) {
      const r = await one('select bool_and(read_receipts) ok from profiles where user_id = any($1)', [[req.me.id, m.other]]);
      if (r.ok) await publish([m.other], { type: 'read', matchId: m.id });
    }
    return {};
  });

  app.delete('/matches/:id', async (req) => {
    const m = await myMatch(req.me.id, idParam(req));
    await tx((c) => endMatch(req.me.id, m.other, c));
    return {};
  });

  app.post('/blocks', perUser(100, '1 day'), async (req) => {
    const { userId } = parse(z.object({ userId: uuid }), req.body);
    if (userId !== req.me.id) await tx((c) => block(req.me.id, userId, c));
    return {};
  });
  app.get('/blocks', async (req) => rows(
    'select b.blocked_id id, p.name from blocks b join profiles p on p.user_id = b.blocked_id where b.blocker_id = $1 order by b.created_at desc', [req.me.id]));
  app.delete('/blocks/:id', async (req) => {
    await run('delete from blocks where blocker_id = $1 and blocked_id = $2', [req.me.id, idParam(req)]);
    return {};
  });

  app.post('/reports', perUser(20, '1 day'), async (req) => {
    const b = parse(z.object({ userId: uuid, category: z.enum(ids(catalog.reportCategories)), details: textField(1000).default('') }), req.body);
    if (b.userId === req.me.id) throw badInput('نمی‌توانید خودتان را گزارش کنید.');
    await tx(async (c) => {
      const target = await one('select phone_hash from users where id = $1', [b.userId], c);
      if (!target) return;
      // Ended matches count too: unmatching first must not let anyone erase the evidence.
      const [x, y] = [req.me.id, b.userId].sort();
      const msgs = await rows(
        `select s.* from matches m join messages s on s.match_id = m.id where m.user_a = $1 and m.user_b = $2 order by s.id desc limit 50`, [x, y], c);
      const evidence = msgs.reverse().map((m) => ({
        from: m.sender_id === b.userId ? 'reported' : 'reporter', at: m.created_at, body: open(m.body_enc, `msg:${m.match_id}:${m.sender_id}`),
      }));
      const { id } = await one('select gen_random_uuid() id', [], c);
      await run('insert into reports (id, reporter_id, reported_id, category, details_enc, evidence_enc, reported_phone) values ($1,$2,$3,$4,$5,$6,$7)',
        [id, req.me.id, b.userId, b.category, seal(b.details, `report:${id}`), evidence.length ? seal(JSON.stringify(evidence), `evidence:${id}`) : null, target.phone_hash], c);
      const n = await one(
        `select count(distinct reporter_id) n, count(distinct reporter_id) filter (where category = 'underage') under
         from reports where reported_id = $1 and status = 'open' and created_at > now() - interval '14 days'`, [b.userId], c);
      // Hides, never bans: a group of people reporting someone out of spite must not be enough to remove them.
      if ((n.n >= 3 || n.under >= 2) && await run(`update users set status = 'limited' where id = $1 and status = 'active'`, [b.userId], c)) {
        await audit(null, 'auto_limited', b.userId, c);
      }
      await block(req.me.id, b.userId, c);
    });
    return {};
  });
}

async function block(me: string, other: string, db: Db) {
  await run('insert into blocks (blocker_id, blocked_id) select $1, id from users where id = $2 on conflict do nothing', [me, other], db);
  await endMatch(me, other, db);
}
