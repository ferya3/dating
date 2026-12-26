import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { config } from './config.ts';
import { signPhoto, sealBytes, openBytes } from './crypto.ts';
import { badInput } from './errors.ts';
import { rows, type Db } from './db.ts';

const dir = (k: 'photos' | 'verify') => path.join(config.uploadDir, k);
const file = (id: string, v: 'full' | 'blur') => path.join(dir('photos'), `${id}.${v}.jpg`);
const selfie = (id: string) => path.join(dir('verify'), id);

export async function prepareStorage() {
  await mkdir(dir('photos'), { recursive: true, mode: 0o700 });
  await mkdir(dir('verify'), { recursive: true, mode: 0o700 });
}

/**
 * Decodes and re-encodes every upload. That drops EXIF (GPS, device, time) and anything
 * hidden in the original file, and guarantees that what we serve is really a JPEG.
 */
async function reencode(input: Buffer): Promise<Buffer> {
  try {
    const img = sharp(input, { limitInputPixels: 60_000_000, failOn: 'error' });
    const m = await img.metadata();
    if (!['jpeg', 'png', 'webp', 'heif'].includes(m.format ?? '')) throw new Error('format');
    if (Math.min(m.width!, m.height!) < 300) throw badInput('عکس خیلی کوچک است. عکسی با کیفیت بهتر انتخاب کنید.');
    return await img.rotate().resize(1440, 1920, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' }).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
  } catch (e) {
    if (e instanceof Error && 'status' in e) throw e;
    throw badInput('این فایل عکس قابل‌خواندن نیست. عکس JPEG یا PNG بفرستید.');
  }
}

async function write(to: string, data: Buffer) {
  const tmp = `${to}.tmp`;
  await writeFile(tmp, data, { mode: 0o600 });
  await rename(tmp, to);
}

export async function savePhoto(id: string, input: Buffer) {
  const full = await reencode(input);
  // Shrunk to 24px before blurring: the detail is gone, not just hidden, so it cannot be sharpened back.
  const tiny = await sharp(full).resize(24, 32, { fit: 'cover' }).toBuffer();
  const blur = await sharp(tiny).resize(480, 640).blur(14).jpeg({ quality: 60 }).toBuffer();
  await Promise.all([write(file(id, 'full'), full), write(file(id, 'blur'), blur)]);
}
export const readPhoto = (id: string, v: 'full' | 'blur') => readFile(file(id, v));
export const deletePhotoFiles = (photoIds: string[]) => Promise.all(
  photoIds.flatMap((id) => [rm(file(id, 'full'), { force: true }), rm(file(id, 'blur'), { force: true })]));

export async function saveSelfie(id: string, input: Buffer) {
  await write(selfie(id), sealBytes(await reencode(input), `selfie:${id}`));
}
export const readSelfie = async (id: string) => openBytes(await readFile(selfie(id)), `selfie:${id}`);
export const deleteSelfie = (id: string) => rm(selfie(id), { force: true });

/** Approved photos of several users, as signed URLs, in display order. */
export async function photoUrls(users: { id: string; blur: boolean }[], db?: Db): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>(users.map((u) => [u.id, []]));
  const blur = new Map(users.map((u) => [u.id, u.blur]));
  const list = await rows(
    `select id, user_id from photos where user_id = any($1) and status = 'approved' order by position, created_at`,
    [users.map((u) => u.id)], db);
  for (const p of list) out.get(p.user_id)!.push(signPhoto(p.id, blur.get(p.user_id) ? 'blur' : 'full'));
  return out;
}
