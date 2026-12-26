import { isValidJalaaliDate, jalaaliMonthLength, toGregorian, toJalaali } from 'jalaali-js';

export const MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

/** Digits are converted by hand: Intl's Persian support differs between devices. */
export const fa = (v: string | number) => String(v).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)]!);
export const latin = (s: string) =>
  s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));

const pad = (n: number, w = 2) => String(n).padStart(w, '0');

/** Jalali parts to YYYY-MM-DD, or null if there is no such day. */
export function jalaliToIso(y: number, m: number, d: number): string | null {
  if (!Number.isInteger(y) || y < 1250 || y > 1500 || !isValidJalaaliDate(y, m, d)) return null;
  const g = toGregorian(y, m, d);
  return `${pad(g.gy, 4)}-${pad(g.gm)}-${pad(g.gd)}`;
}
export const monthLength = jalaaliMonthLength;

export function ageOf(iso: string, now = new Date()): number {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const before = now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d);
  return now.getUTCFullYear() - y - (before ? 1 : 0);
}

export const clock = (t: string | Date) => { const d = new Date(t); return fa(`${pad(d.getHours())}:${pad(d.getMinutes())}`); };

export function day(t: string | Date, now = new Date()): string {
  const d = new Date(t);
  const midnight = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((midnight(now) - midnight(d)) / 86_400_000);
  if (diff === 0) return 'امروز';
  if (diff === 1) return 'دیروز';
  const j = toJalaali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  const thisYear = toJalaali(now.getFullYear(), now.getMonth() + 1, now.getDate()).jy;
  return `${fa(j.jd)} ${MONTHS[j.jm - 1]}${j.jy === thisYear ? '' : ` ${fa(j.jy)}`}`;
}
export const shortTime = (t: string | Date) => { const d = day(t); return d === 'امروز' ? clock(t) : d; };
