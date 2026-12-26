import type { FastifyInstance } from 'fastify';
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { catalog } from '../catalog.ts';
import { checkTotp, open, signPhoto } from '../crypto.ts';
import { audit, one, rows, run, tx } from '../db.ts';
import { ApiError, notFound } from '../errors.ts';
import { idParam, parse, perUser, requireAdmin, requireUser } from '../http.ts';
import { deletePhotoFiles, deleteSelfie, readSelfie } from '../photos.ts';
import { publish } from '../realtime.ts';
import { ageOf } from '../text.ts';

export async function adminRoutes(app: FastifyInstance) {
  for (const [url, file, type] of [['/admin', 'admin.html', 'text/html'], ['/admin.js', 'admin.js', 'text/javascript']] as const) {
    app.get(url, async (_req, reply) => reply.type(`${type}; charset=utf-8`)
      .header('content-security-policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' blob:; form-action 'none'; base-uri 'none'; frame-ancestors 'none'")
      .send(await readFile(new URL(`../admin/${file}`, import.meta.url))));
  }

  // A phone number can be hijacked (SIM swap), so an SMS login alone never opens the admin side.
  app.register(async (a) => {
    a.addHook('onRequest', requireUser);
    a.post('/admin/unlock', perUser(5, '5 minutes'), async (req) => {
      if (req.me.role !== 'moderator') throw notFound();
      const { code } = parse(z.object({ code: z.string().regex(/^\d{6}$/) }), req.body);
      const u = await one('select totp_enc from users where id = $1', [req.me.id]);
      const step = u.totp_enc && checkTotp(open(u.totp_enc, 'totp'), code);
      // The step only moves forward, so a code that was watched being typed cannot be used again.
      if (!step || !await run('update users set totp_last_step = $2 where id = $1 and totp_last_step < $2', [req.me.id, step])) {
        await audit(req.me.id, 'admin_unlock_failed');
        throw new ApiError(400, 'bad_code', 'کد درست نیست.');
      }
      await run(`update sessions set admin_until = now() + interval '1 hour' where id = $1`, [req.me.sid]);
      await audit(req.me.id, 'admin_unlock');
      return {};
    });
  });

  app.register(async (a) => {
    a.addHook('onRequest', requireAdmin);

    a.get('/admin/queue', async () => {
      const photos = await rows(
        `select ph.id, ph.user_id, p.name, p.birth_date, p.verified_at is not null verified,
           (select coalesce(array_agg(o.id order by o.position), '{}') from photos o where o.user_id = ph.user_id and o.status = 'approved') others
         from photos ph join profiles p on p.user_id = ph.user_id where ph.status = 'pending' order by ph.created_at limit 50`);
      const verifications = await rows(
        `select v.id, v.user_id, v.pose, p.name, p.birth_date,
           (select coalesce(array_agg(o.id order by o.position), '{}') from photos o where o.user_id = v.user_id and o.status <> 'rejected') others
         from verifications v join profiles p on p.user_id = v.user_id where v.submitted order by v.created_at limit 50`);
      const reports = await rows(
        `select r.id, r.category, r.created_at, r.evidence_enc is not null has_evidence, r.details_enc, u.id user_id, u.status, u.warnings, p.name, p.birth_date, p.bio,
           (select count(distinct reporter_id) from reports x where x.reported_phone = r.reported_phone) reporters
         from reports r left join users u on u.id = r.reported_id left join profiles p on p.user_id = u.id where r.status = 'open'
         order by r.category in ('underage','threat','offline') desc, r.created_at limit 50`);
      const url = (ids: string[]) => ids.map((id) => signPhoto(id, 'full'));
      return {
        photos: photos.map((p) => ({ id: p.id, name: p.name, age: ageOf(p.birth_date), verified: p.verified, url: signPhoto(p.id, 'full'), others: url(p.others) })),
        verifications: verifications.map((v) => ({ id: v.id, name: v.name, age: ageOf(v.birth_date), pose: catalog.poses.find((x) => x.id === v.pose)?.label, others: url(v.others) })),
        reports: reports.map((r) => ({
          id: r.id, category: catalog.reportCategories.find((x) => x.id === r.category)?.label, createdAt: r.created_at, hasEvidence: r.has_evidence,
          details: open(r.details_enc, `report:${r.id}`), name: r.name ?? '(حساب حذف شده)', age: r.birth_date && ageOf(r.birth_date), bio: r.bio, status: r.status, warnings: r.warnings, reporters: r.reporters,
        })),
      };
    });

    a.post('/admin/photos/:id', async (req) => {
      const { approve } = parse(z.object({ approve: z.boolean() }), req.body);
      const id = idParam(req);
      if (!await run(`update photos set status = $2 where id = $1 and status = 'pending'`, [id, approve ? 'approved' : 'rejected'])) throw notFound();
      if (!approve) await deletePhotoFiles([id]);
      await audit(req.me.id, approve ? 'photo_approved' : 'photo_rejected', id);
      return {};
    });

    a.get('/admin/verifications/:id/selfie', async (req, reply) => {
      const id = idParam(req);
      if (!await one('select 1 from verifications where id = $1 and submitted', [id])) throw notFound();
      await audit(req.me.id, 'selfie_viewed', id);
      return reply.type('image/jpeg').header('cache-control', 'no-store').send(await readSelfie(id));
    });

    a.post('/admin/verifications/:id', async (req) => {
      const { approve } = parse(z.object({ approve: z.boolean() }), req.body);
      const id = idParam(req);
      await tx(async (c) => {
        const v = await one('delete from verifications where id = $1 and submitted returning user_id', [id], c);
        if (!v) throw notFound();
        if (approve) await run('update profiles set verified_at = now() where user_id = $1', [v.user_id], c);
        await audit(req.me.id, approve ? 'verification_approved' : 'verification_rejected', v.user_id, c);
      });
      // Whatever the decision, the selfie has served its purpose.
      await deleteSelfie(id);
      return {};
    });

    // Private messages are only ever readable here, only for a reported conversation, and every look is logged.
    a.get('/admin/reports/:id/evidence', async (req) => {
      const id = idParam(req);
      const r = await one('select evidence_enc from reports where id = $1', [id]);
      if (!r?.evidence_enc) throw notFound();
      await audit(req.me.id, 'evidence_viewed', id);
      return JSON.parse(open(r.evidence_enc, `evidence:${id}`));
    });

    a.post('/admin/reports/:id', async (req) => {
      const { action } = parse(z.object({ action: z.enum(['dismiss', 'warn', 'ban']) }), req.body);
      const id = idParam(req);
      await tx(async (c) => {
        const r = await one(`select reported_id, reported_phone from reports where id = $1 and status = 'open' for update`, [id], c);
        if (!r) throw notFound();
        const uid = r.reported_id;
        if (action === 'ban') {
          // By phone, not id: they may have deleted the account and come back with the same number.
          await run(`update users set status = 'banned' where phone_hash = $1`, [r.reported_phone], c);
          await run('insert into banned_phones (phone_hash) values ($1) on conflict do nothing', [r.reported_phone], c);
          await run('delete from sessions where user_id in (select id from users where phone_hash = $1)', [r.reported_phone], c);
          if (uid) await publish([uid], { type: 'revoked' }, c);
          await run(`update reports set status = 'banned', resolved_at = now() where reported_phone = $1 and status = 'open'`, [r.reported_phone], c);
        } else {
          if (action === 'warn') await run('update users set warnings = warnings + 1 where id = $1', [uid], c);
          await run('update reports set status = $2, resolved_at = now() where id = $1', [id, action === 'warn' ? 'warned' : 'dismissed'], c);
          await run(`update users set status = 'active' where id = $1 and status = 'limited'
            and not exists (select 1 from reports where reported_id = $1 and status = 'open')`, [uid], c);
        }
        await audit(req.me.id, `report_${action}`, uid ?? id, c);
      });
      return {};
    });
  });
}
