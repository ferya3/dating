import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import WebSocket from 'ws';
import { cleanup, crypto, db, devOutbox, jpeg, like, man, matched, member, newPhone, say, sees, start, User } from './helpers.ts';

let app: Awaited<ReturnType<typeof start>>['app'], stop: () => Promise<void>;
before(async () => { ({ app, stop } = await start()); });
after(() => stop());
const { default: sharp } = await import('sharp');

test('login: wrong codes run out, right code works once', async () => {
  const u = new User(app, newPhone());
  await db.run('delete from otp_sends');
  await u.call('POST', '/auth/code', { phone: u.phone });
  const code = devOutbox.get(u.phone)!;
  const wrong = code === '111111' ? '222222' : '111111';
  // In parallel: guesses must not share an attempt.
  const tries = await Promise.all(Array.from({ length: 5 }, () => u.call('POST', '/auth/verify', { phone: u.phone, code: wrong })));
  assert.ok(tries.every((t) => t.status === 400));
  assert.equal((await u.call('POST', '/auth/verify', { phone: u.phone, code })).status, 400, 'locked after five guesses');
  assert.equal((await u.login()).status, 200);
  assert.equal((await u.call('POST', '/auth/verify', { phone: u.phone, code: devOutbox.get(u.phone) })).status, 400, 'codes are single use');
});

test('login: one code used twice at once opens one session', async () => {
  const u = new User(app, newPhone());
  await db.run('delete from otp_sends');
  await u.call('POST', '/auth/code', { phone: u.phone });
  const body = { phone: u.phone, code: devOutbox.get(u.phone) };
  const r = await Promise.all([u.call('POST', '/auth/verify', body), u.call('POST', '/auth/verify', body)]);
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 400]);
});

test('login: sending codes is limited, even in parallel', async () => {
  await db.run('delete from otp_sends');
  const u = new User(app, newPhone());
  const r = await Promise.all(Array.from({ length: 4 }, () => u.call('POST', '/auth/code', { phone: u.phone })));
  assert.equal(r.filter((x) => x.status === 200).length, 1);
  // Another number from the same address, until the per-IP limit.
  const many = [];
  for (let i = 0; i < 32; i++) many.push((await u.call('POST', '/auth/code', { phone: newPhone() })).status);
  assert.equal(many.filter((s) => s === 200).length, 29);
});

test('sessions: refresh rotates, replay of an old token ends the session', async () => {
  const u = new User(app, newPhone()); await u.login();
  const old = u.refresh;
  const r1 = await u.call('POST', '/auth/refresh', { refreshToken: old });
  assert.equal(r1.status, 200);
  assert.equal((await u.call('GET', '/me')).status, 401, 'previous access token is dead');
  u.token = r1.body.accessToken;
  await db.run(`update sessions set rotated_at = now() - interval '5 minutes'`);
  assert.equal((await u.call('POST', '/auth/refresh', { refreshToken: old })).status, 401);
  assert.equal((await u.call('GET', '/me')).status, 401, 'the thief and the owner are both signed out');
});

test('sessions: one device can sign another out, but not someone else\'s', async () => {
  const u = new User(app, newPhone()); await u.login();
  const first = u.token; await u.login();
  const list = (await u.call('GET', '/me/sessions')).body;
  const other = list.find((s: any) => !s.current);
  const stranger = new User(app, newPhone()); await stranger.login();
  assert.equal((await stranger.call('DELETE', `/me/sessions/${other.id}`)).status, 404);
  assert.equal((await u.call('DELETE', `/me/sessions/${other.id}`)).status, 200);
  u.token = first;
  assert.equal((await u.call('GET', '/me')).status, 401);
});

test('minors are refused, and cannot retry with another birth date', async () => {
  const u = new User(app, newPhone()); await u.login();
  const p = { name: 'نوجوان', gender: 'man', seeking: 'women', intent: 'dating', city: 'tehran' };
  const y = new Date().getUTCFullYear();
  assert.equal((await u.call('POST', '/me/profile', { ...p, birth_date: `${y - 15}-02-28` })).body.code, 'underage');
  assert.equal((await u.call('POST', '/me/profile', { ...p, birth_date: '1990-01-01' })).body.code, 'underage');
});

test('profile: birth date, gender and unknown fields cannot be patched; contacts are refused', async () => {
  const u = await member(app);
  for (const bad of [{ birth_date: '2000-01-01' }, { gender: 'man' }, { verified_at: '2020-01-01' }, { 'name = name; --': 1 }])
    assert.equal((await u.call('PATCH', '/me/profile', bad)).status, 400);
  assert.equal((await u.call('PATCH', '/me/profile', { bio: 'زنگ بزن ۰۹۱۲۱۲۳۴۵۶۷' })).status, 400);
  assert.equal((await u.call('PATCH', '/me/profile', { bio: 'عاشق کوه و چای' })).status, 200);
});

test('photos: metadata is stripped, fakes refused, links expire and cannot be forged', async () => {
  const u = await member(app);
  const raw = await jpeg();
  assert.ok((await sharp(raw).metadata()).exif, 'the test image does carry EXIF');
  const p = (await u.call('POST', '/me/photos', raw, { 'content-type': 'image/jpeg' })).body;
  assert.equal(p.status, 'pending');
  const got = await app.inject(p.url);
  assert.equal(got.statusCode, 200);
  assert.equal((await sharp(got.rawPayload).metadata()).exif, undefined);
  assert.ok(!got.rawPayload.includes('SECRET-PHONE'));
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><script/></svg>');
  for (const bad of [Buffer.from('<?php evil'), svg]) assert.equal((await u.call('POST', '/me/photos', bad, { 'content-type': 'image/jpeg' })).status, 400);
  assert.equal((await app.inject(p.url.replace('v=full', 'v=blur'))).statusCode, 404);
  assert.equal((await app.inject(p.url.replace(/e=\d+/, 'e=9999999999'))).statusCode, 404);
  const old = crypto.signPhoto(p.id, 'full', Date.now() - 3 * 3600_000);
  assert.equal((await app.inject(old)).statusCode, 404);
  const other = await member(app);
  assert.equal((await other.call('DELETE', `/me/photos/${p.id}`)).status, 404);
  assert.equal((await u.call('DELETE', `/me/photos/${p.id}`)).status, 200);
  assert.equal((await app.inject(p.url)).statusCode, 404);
});

test('private photos stay blurred until there is a match', async () => {
  const a = await member(app, {}, { private_photos: true }), b = await member(app, man);
  const card = (await b.call('GET', '/discover')).body.people.find((p: any) => p.id === a.id);
  assert.equal(card.blurred, true);
  assert.ok(card.photos.every((u: string) => u.includes('v=blur')));
  await like(a, b); await like(b, a);
  const m = (await b.call('GET', '/matches')).body.find((x: any) => x.person.id === a.id);
  assert.ok(m.person.photos.every((u: string) => u.includes('v=full')));
});

test('cards never carry private fields', async () => {
  const a = await member(app), b = await member(app, man);
  const card = (await b.call('GET', '/discover')).body.people.find((p: any) => p.id === a.id);
  for (const k of ['birth_date', 'birthDate', 'seeking', 'phone', 'incognito', 'last_active_at', 'lastActiveAt', 'likes_me']) assert.ok(!(k in card), k);
});

test('discovery respects preferences on both sides', async () => {
  const young = await member(app, { birth_date: '2003-01-01' }, { pref_age_min: 18, pref_age_max: 26 });
  const older = await member(app, { ...man, birth_date: '1980-01-01' }, { pref_age_min: 18, pref_age_max: 60 });
  assert.equal(await sees(older, young), false, 'she does not want to be shown to him');
  const w = await member(app), w2 = await member(app);
  assert.equal(await sees(w, w2), false);
});

test('hidden, incognito and unreviewed members do not appear and cannot be probed', async () => {
  const b = await member(app, man);
  const hidden = await member(app, {}, { hidden: true });
  const incog = await member(app, {}, { incognito: true });
  const pending = await member(app); await db.run(`update photos set status = 'pending' where user_id = $1`, [pending.id]);
  for (const x of [hidden, incog, pending]) {
    assert.equal(await sees(b, x), false);
    assert.equal((await like(b, x)).status, 404);
  }
  await like(incog, b);
  assert.equal(await sees(b, incog), true, 'an incognito member is visible to people they liked');
});

test('hiding from a phone number works both ways, also for numbers that join later', async () => {
  const a = await member(app), b = await member(app, man);
  assert.equal(await sees(b, a), true);
  await a.call('POST', '/me/phone-blocks', { phone: '0' + b.phone.slice(3) });
  assert.equal(await sees(b, a), false);
  assert.equal(await sees(a, b), false);
  const stored = JSON.stringify(await db.rows('select * from phone_blocks'));
  assert.ok(!stored.includes(b.phone.slice(3)));
});

test('simultaneous likes make exactly one match', async () => {
  for (let i = 0; i < 5; i++) {
    const a = await member(app), b = await member(app, man);
    const r = await Promise.all([like(a, b), like(b, a)]);
    assert.equal(r.filter((x) => x.body.match).length, 1);
  }
});

test('daily like limit holds under parallel requests', async () => {
  const a = await member(app);
  const men = await Promise.all(Array.from({ length: 8 }, () => member(app, man)));
  const r = await Promise.all(men.map((m) => like(a, m)));
  assert.equal(r.filter((x) => x.status === 200).length, 5);
  assert.equal(r.filter((x) => x.body.code === 'like_limit').length, 3);
});

test('like notes: seen in likes, become the first messages, no contacts allowed', async () => {
  const a = await member(app), b = await member(app, man);
  assert.equal((await like(a, b, 'بیا تلگرام')).status, 400);
  await like(a, b, 'سه‌تار زدنت را بیشتر تعریف کن');
  assert.equal((await b.call('GET', '/likes')).body[0].note, 'سه‌تار زدنت را بیشتر تعریف کن');
  const m = (await like(b, a, 'حتماً!')).body.match.id;
  const msgs = (await a.call('GET', `/matches/${m}/messages`)).body;
  assert.deepEqual(msgs.map((x: any) => x.body), ['حتماً!', 'سه‌تار زدنت را بیشتر تعریف کن']);
});

test('undo brings back only the last pass', async () => {
  const a = await member(app), b = await member(app, man);
  await a.call('POST', '/swipes', { userId: b.id, kind: 'pass' });
  assert.equal(await sees(a, b), false);
  assert.equal((await a.call('POST', '/swipes/undo')).body.person.id, b.id);
  assert.equal(await sees(a, b), true);
  await like(a, b);
  assert.equal((await a.call('POST', '/swipes/undo')).status, 409);
});

test('chat: outsiders get nothing, retries do not duplicate, text is encrypted in the database', async () => {
  const { a, b, m } = await matched(app);
  const eve = await member(app);
  for (const [method, url, body] of [['GET', `/matches/${m}/messages`], ['POST', `/matches/${m}/messages`, { clientId: globalThis.crypto.randomUUID(), body: 'hi' }], ['POST', `/matches/${m}/read`], ['DELETE', `/matches/${m}`]] as const)
    assert.equal((await eve.call(method, url, body)).status, 404, `${method} ${url}`);
  const clientId = globalThis.crypto.randomUUID();
  const send = () => a.call('POST', `/matches/${m}/messages`, { clientId, body: 'رازِ من' });
  const [r1, r2] = await Promise.all([send(), send()]);
  assert.equal(r1.body.id, r2.body.id);
  assert.equal((await b.call('GET', `/matches/${m}/messages`)).body.length, 1);
  const raw = await db.one('select body_enc from messages where match_id = $1', [m]);
  assert.ok(!raw.body_enc.includes(Buffer.from('رازِ من')));
});

test('chat: money and abuse ask the sender first and warn the receiver', async () => {
  const { a, b, m } = await matched(app);
  assert.equal((await say(a, m, 'یه مقدار پول لازم دارم، کارت به کارت کن')).body.code, 'confirm_money');
  assert.equal((await say(a, m, 'یه مقدار پول لازم دارم، کارت به کارت کن', { confirmed: true })).status, 200);
  assert.deepEqual((await b.call('GET', `/matches/${m}/messages`)).body[0].flags, ['money']);
});

test('chat: read receipts are reciprocal', async () => {
  const { a, b, m } = await matched(app);
  await say(a, m, 'سلام');
  await b.call('POST', `/matches/${m}/read`);
  const read = async () => (await a.call('GET', `/matches/${m}/messages`)).body[0].read;
  assert.equal(await read(), true);
  await b.call('PATCH', '/me/profile', { read_receipts: false });
  assert.equal(await read(), false);
});

test('blocking ends the chat and hides both people', async () => {
  const { a, b, m } = await matched(app);
  await a.call('POST', '/blocks', { userId: b.id });
  assert.equal((await say(b, m, 'الو؟')).status, 404);
  assert.equal((await b.call('GET', '/matches')).body.length, 0);
  assert.equal((await like(b, a)).status, 404);
});

test('moderation: TOTP needed, evidence survives unmatch and account deletion, ban sticks to the number', async () => {
  const { a, b, m } = await matched(app);
  await say(b, m, 'اگر پول ندهی عکس‌هایت را پخش می‌کنم', { confirmed: true });
  await b.call('DELETE', `/matches/${m}`);
  assert.equal((await a.call('POST', '/reports', { userId: b.id, category: 'threat', details: 'اخاذی' })).status, 200);
  await b.call('DELETE', '/me', { confirm: 'حذف' });

  const mod = await member(app);
  assert.equal((await mod.call('GET', '/admin/queue')).status, 404, 'members cannot tell the route exists');
  const secret = crypto.newTotpSecret();
  await db.run(`update users set role = 'moderator', totp_enc = $2 where id = $1`, [mod.id, crypto.seal(secret, 'totp')]);
  assert.equal((await mod.call('GET', '/admin/queue')).status, 403);
  const code = crypto.totpAt(secret, crypto.totpStep());
  assert.equal((await mod.call('POST', '/admin/unlock', { code })).status, 200);
  assert.equal((await mod.call('POST', '/admin/unlock', { code })).status, 400, 'a code works once');

  const report = (await mod.call('GET', '/admin/queue')).body.reports.find((r: any) => r.details === 'اخاذی');
  const ev = (await mod.call('GET', `/admin/reports/${report.id}/evidence`)).body;
  assert.equal(ev[0].from, 'reported');
  assert.ok(await db.one(`select 1 from audit_log where action = 'evidence_viewed' and actor_id = $1`, [mod.id]));
  assert.equal((await mod.call('POST', `/admin/reports/${report.id}`, { action: 'ban' })).status, 200);
  assert.equal((await b.login()).body.code, 'banned');
});

test('three separate reporters hide someone; one person reporting three times does not', async () => {
  const bad = await member(app, man);
  const w = await Promise.all([1, 2, 3].map(() => member(app)));
  const report = (u: User) => u.call('POST', '/reports', { userId: bad.id, category: 'harassment' });
  await report(w[0]!); await report(w[0]!); await report(w[0]!);
  const status = async () => (await db.one('select status from users where id = $1', [bad.id])).status;
  assert.equal(await status(), 'active');
  await report(w[1]!); await report(w[2]!);
  assert.equal(await status(), 'limited');
  const viewer = await member(app);
  assert.equal(await sees(viewer, bad), false);
});

test('verification: selfie is encrypted on disk and deleted after the decision', async () => {
  const u = await member(app);
  const early = await u.call('POST', '/me/verification/photo', await jpeg(), { 'content-type': 'image/jpeg' });
  assert.equal(early.status, 409);
  assert.ok((await u.call('POST', '/me/verification')).body.pose);
  assert.equal((await u.call('POST', '/me/verification/photo', await jpeg(), { 'content-type': 'image/jpeg' })).status, 200);
  const { id } = await db.one('select id from verifications where user_id = $1', [u.id]);
  const dir = `${process.env.UPLOAD_DIR}/verify`;
  const { readFileSync } = await import('node:fs');
  await assert.rejects(sharp(readFileSync(`${dir}/${id}`)).metadata());
  const mod = await member(app);
  await db.run(`update users set role = 'moderator' where id = $1`, [mod.id]);
  await db.run(`update sessions set admin_until = now() + interval '1 hour' where user_id = $1`, [mod.id]);
  assert.equal((await mod.call('GET', `/admin/verifications/${id}/selfie`)).status, 200);
  await mod.call('POST', `/admin/verifications/${id}`, { approve: true });
  assert.equal((await u.call('GET', '/me')).body.verification, 'verified');
  assert.ok(!readdirSync(dir).includes(id));
});

test('deleting an account removes the person, photos and messages', async () => {
  const { a, b, m } = await matched(app);
  await say(a, m, 'خداحافظ');
  const exported = (await a.call('GET', '/me/export')).body;
  assert.equal(exported.messages[0].body, 'خداحافظ');
  const photos = (await a.call('GET', '/me')).body.photos;
  assert.equal((await a.call('DELETE', '/me', {})).status, 400);
  assert.equal((await a.call('DELETE', '/me', { confirm: 'حذف' })).status, 200);
  assert.equal((await a.call('GET', '/me')).status, 401);
  assert.equal((await app.inject(photos[0].url)).statusCode, 404);
  assert.equal((await b.call('GET', '/matches')).body.length, 0);
  assert.equal((await db.one('select count(*) n from messages where match_id = $1', [m])).n, 0);
});

test('realtime: needs a token, delivers ids only, closes on sign-out', async () => {
  const { a, b, m } = await matched(app);
  await app.listen({ port: 0, host: '127.0.0.1' });
  const url = `ws://127.0.0.1:${(app.server.address() as any).port}/realtime`;
  const bad = new WebSocket(url);
  bad.on('open', () => bad.send('{"token":"nope"}'));
  assert.equal(await new Promise((r) => bad.on('close', r)), 4401);

  const ws = new WebSocket(url);
  const seen: any[] = []; let wake = () => {};
  ws.on('message', (d) => { seen.push(JSON.parse(d.toString())); wake(); });
  const until = async (type: string) => { while (!seen.some((e) => e.type === type)) await new Promise<void>((r) => { wake = r; }); };
  ws.on('open', () => ws.send(JSON.stringify({ token: b.token })));
  await until('ready');
  await say(a, m, 'سلام از راه دور');
  await until('message');
  assert.deepEqual(seen.find((e) => e.type === 'message'), { type: 'message', matchId: m });
  const closed = new Promise((r) => ws.on('close', r));
  await b.call('POST', '/auth/logout');
  assert.equal(await closed, 4401);
});

test('cleanup keeps live data and removes old matches', async () => {
  const { m } = await matched(app), { m: live } = await matched(app);
  await db.run(`update matches set ended_at = now() - interval '31 days' where id = $1`, [m]);
  await cleanup();
  assert.equal(await db.one('select 1 from matches where id = $1', [m]), undefined);
  assert.ok(await db.one('select 1 from matches where id = $1', [live]));
});
