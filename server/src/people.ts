import { rows, type Db } from './db.ts';
import { ageOf } from './text.ts';
import { photoUrls } from './photos.ts';

/**
 * SQL condition: may viewer $1 be shown member (tu, tp)?
 * Discovery, likes and "like someone" all use this one rule, so none can be used to get round another.
 */
export const VISIBLE = `
  tu.status = 'active' and tu.id <> $1 and not tp.hidden
  and tp.seeking in ('everyone', case vp.gender when 'woman' then 'women' else 'men' end)
  and vp.seeking in ('everyone', case tp.gender when 'woman' then 'women' else 'men' end)
  and (not tp.incognito or exists (select 1 from swipes i where i.from_id = tu.id and i.to_id = $1 and i.kind = 'like'))
  and exists (select 1 from photos ph where ph.user_id = tu.id and ph.status = 'approved')
  and not exists (select 1 from blocks b where (b.blocker_id = $1 and b.blocked_id = tu.id) or (b.blocker_id = tu.id and b.blocked_id = $1))
  and not exists (select 1 from phone_blocks pb where (pb.user_id = $1 and pb.phone_hash = tu.phone_hash) or (pb.user_id = tu.id and pb.phone_hash = vu.phone_hash))`;

/** Tables VISIBLE refers to: the viewer (vu, vp) and the other member (tu, tp). */
export const FROM_VIEWER = `from users vu join profiles vp on vp.user_id = vu.id and vu.id = $1
  cross join users tu join profiles tp on tp.user_id = tu.id`;

/** The public side of a profile. Age, never the birth date; whom they seek is never exposed. */
export async function cards(userIds: string[], opts: { reveal: boolean }, db?: Db) {
  if (!userIds.length) return new Map<string, Card>();
  const list = await rows(
    `select p.*, u.last_active_at from profiles p join users u on u.id = p.user_id where p.user_id = any($1)`, [userIds], db);
  const photos = await photoUrls(list.map((p) => ({ id: p.user_id, blur: p.private_photos && !opts.reveal })), db);
  return new Map(list.map((p) => [p.user_id as string, {
    id: p.user_id as string, name: p.name as string, age: ageOf(p.birth_date), gender: p.gender as string,
    intent: p.intent as string, city: p.city as string, bio: p.bio as string,
    height: p.height as number | null, education: p.education as string | null, job: p.job as string,
    smoking: p.smoking as string | null, marital: p.marital as string | null, children: p.children as string | null,
    interests: p.interests as string[], prompts: p.prompts as { id: string; answer: string }[],
    verified: !!p.verified_at, photos: photos.get(p.user_id)!, blurred: p.private_photos && !opts.reveal,
    // Deliberately vague: "online now" is a tracking tool.
    activeLately: p.show_active && Date.now() - p.last_active_at.getTime() < 3 * 86_400_000,
  }]));
}
export type Card = {
  id: string; name: string; age: number; gender: string; intent: string; city: string; bio: string;
  height: number | null; education: string | null; job: string; smoking: string | null; marital: string | null;
  children: string | null; interests: string[]; prompts: { id: string; answer: string }[];
  verified: boolean; photos: string[]; blurred: boolean; activeLately: boolean;
};
