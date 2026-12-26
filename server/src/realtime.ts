import pg from 'pg';
import type { FastifyInstance } from 'fastify';
import type { WebSocket } from 'ws';
import { config } from './config.ts';
import { type Db, one, pool, rows, run } from './db.ts';
import { authenticate, type Me } from './http.ts';

/**
 * Events travel through Postgres NOTIFY, so any number of server instances work together.
 * They carry ids only, never message text; the app fetches content over the authorised API.
 */
export type Event =
  | { type: 'message' | 'read' | 'typing' | 'match' | 'unmatch'; matchId: string }
  | { type: 'like' }
  | { type: 'revoked'; sid?: string };

type Sock = { ws: WebSocket; me: Me; lastTyping: number };
const socks = new Map<string, Set<Sock>>();

export const publish = (to: string[], event: Event, db: Db = pool) =>
  run(`select pg_notify('anar', $1)`, [JSON.stringify({ to, event })], db);

function deliver(payload: string) {
  const { to, event } = JSON.parse(payload) as { to: string[]; event: Event };
  for (const uid of to) for (const s of socks.get(uid) ?? []) {
    if (event.type === 'revoked') {
      if (!event.sid || event.sid === s.me.sid) s.ws.close(4401);
    } else s.ws.send(JSON.stringify(event));
  }
}

export async function realtime(app: FastifyInstance) {
  let listener: pg.Client | undefined;
  let stopped = false;
  const listen = async () => {
    if (stopped) return;
    const c = new pg.Client({ connectionString: config.databaseUrl });
    let retried = false;
    const retry = () => { if (!retried && !stopped) { retried = true; setTimeout(listen, 2000); } };
    c.on('notification', (n) => deliver(n.payload!));
    c.on('error', retry);
    c.on('end', retry);
    try { await c.connect(); await c.query('listen anar'); listener = c; } catch { retry(); }
  };
  await listen();

  // Catches sessions that ended without an event (expiry, deletion).
  const sweep = setInterval(async () => {
    const all = [...socks.values()].flatMap((s) => [...s]);
    if (!all.length) return;
    try {
      const live = new Set((await rows(
        `select s.id from sessions s join users u on u.id = s.user_id
         where s.id = any($1) and s.expires_at > now() and u.status <> 'banned'`, [all.map((s) => s.me.sid)])).map((r) => r.id));
      for (const s of all) if (!live.has(s.me.sid)) s.ws.close(4401);
    } catch (e) { app.log.error(e, 'realtime sweep failed'); }
  }, 60_000);
  sweep.unref();

  app.addHook('onClose', async () => { stopped = true; clearInterval(sweep); await listener?.end(); });

  app.get('/realtime', { websocket: true }, (ws, req) => {
    // Browsers attach no CORS check to WebSockets. The token is sent as the first message, not
    // as a cookie or in the URL, so there is nothing for a foreign page to ride on and nothing to log.
    let sock: Sock | undefined;
    let busy = false;
    const timer = setTimeout(() => ws.close(4408), 5000);
    ws.on('error', (e) => req.log.debug(e));
    ws.on('close', () => {
      clearTimeout(timer);
      if (!sock) return;
      const set = socks.get(sock.me.id);
      set?.delete(sock);
      if (!set?.size) socks.delete(sock.me.id);
    });
    ws.on('message', async (raw) => {
      if (busy) return;
      busy = true;
      try {
        const m = JSON.parse(raw.toString());
        if (!sock) {
          const me = await authenticate(String(m.token ?? ''));
          if (!me || ws.readyState !== ws.OPEN) return ws.close(4401);
          clearTimeout(timer);
          sock = { ws, me, lastTyping: 0 };
          if (!socks.has(me.id)) socks.set(me.id, new Set());
          socks.get(me.id)!.add(sock);
          ws.send('{"type":"ready"}');
        } else if (m.type === 'typing' && Date.now() - sock.lastTyping > 2000) {
          sock.lastTyping = Date.now();
          const id = String(m.matchId);
          const match = await one(
            `select case when user_a = $2 then user_b else user_a end other from matches
             where id::text = $1 and ended_at is null and $2 in (user_a, user_b)`, [id, sock.me.id]);
          if (match) await publish([match.other], { type: 'typing', matchId: id });
        }
      } catch { ws.close(4400); } finally { busy = false; }
    });
  });
}
