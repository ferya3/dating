/** Persian/Arabic digits to ASCII; Arabic kaf/yeh to Persian; zero-width characters used to dodge filters removed. */
export function normalize(s: string): string {
  return s
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\u0640]/g, '');
}

/** Drops control and bidi-override characters that can disguise text; keeps ZWNJ, which Persian needs. */
export const clean = (s: string) =>
  s.replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').trim();

/** E.164, or null. Accepts 0912…, 912…, 98912…, +98…, 0098… and other countries with + or 00. */
export function parsePhone(input: string): string | null {
  let p = normalize(input).replace(/[\s\-().]/g, '');
  if (p.startsWith('00')) p = '+' + p.slice(2);
  if (/^09\d{9}$/.test(p)) p = '+98' + p.slice(1);
  else if (/^9\d{9}$/.test(p)) p = '+98' + p;
  else if (/^989\d{9}$/.test(p)) p = '+' + p;
  if (p.startsWith('+98')) return /^\+989\d{9}$/.test(p) ? p : null;
  return /^\+[1-9]\d{7,14}$/.test(p) ? p : null;
}

export function luhn(d: string): boolean {
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
  }
  return sum % 10 === 0;
}

export type Flag = 'money' | 'link' | 'contact' | 'abuse';

const MONEY = /(?:^|[^آ-ی])(کارت به کارت|شماره کارت|شماره شبا|واریز|حواله|قرض|وام|تتر|بیت ?کوین|رمز ?ارز|ارز دیجیتال|سرمایه ?گذاری|گیفت ?کارت|پول (بفرست|لازم|بده|بزن)|usdt|bitcoin|crypto|gift ?card)(?=$|[^آ-ی])/i;
const LINK = /(https?:\/\/|www\.|t\.me\/|\b[a-z0-9-]{2,}\.(com|ir|net|org|me|io|xyz|info|site|online|link|app|top)\b)/i;
const CONTACT = /(@[a-z0-9_.]{4,}|تلگرام|واتساپ|واتس اپ|اینستا|telegram|whatsapp)/i;
// Deliberately short: this only asks the sender to think twice. Reports catch the rest.
const ABUSE = /(^|[^آ-ی])(جنده|کونی|حرومزاده|حرامزاده|کثافت|بی ?شرف|می ?کشمت|عکس لخت|عکستو پخش|آبروتو می ?برم|kos ?kesh|jende)(?=$|[^آ-ی])/i;

export function scan(text: string): Flag[] {
  const t = normalize(text.replace(/\u200c/g, ' ')).replace(/ +/g, ' ');
  const f = new Set<Flag>();
  const compact = t.replace(/[\s\-._]/g, '');
  for (const m of compact.matchAll(/\d{16,}/g)) {
    for (let i = 0; i + 16 <= m[0].length; i++) if (luhn(m[0].slice(i, i + 16))) f.add('money');
  }
  if (/ir\d{24}/i.test(compact) || MONEY.test(t)) f.add('money');
  if (LINK.test(t)) f.add('link');
  if (/(\+98|0098|0)9\d{9}(?!\d)/.test(compact) || CONTACT.test(t)) f.add('contact');
  if (ABUSE.test(t)) f.add('abuse');
  return [...f];
}

/** Whole years between a YYYY-MM-DD date and today (UTC). */
export function ageOf(birth: string, now = new Date()): number {
  const [y, m, d] = birth.split('-').map(Number) as [number, number, number];
  const before = now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d);
  return now.getUTCFullYear() - y - (before ? 1 : 0);
}

export function validDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
