import { isValidJalaaliDate, toGregorian } from "jalaali-js";

export const fa = (n: number | string) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]!);
export const digits = (s: string) => s.replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660));
export const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];

/** Jalali parts to YYYY-MM-DD, or null. */
export function birthDate(y: string, m: string, d: string): string | null {
  const [a, b, c] = [y, m, d].map((x) => Number(digits(x))) as [number, number, number];
  if (!isValidJalaaliDate(a, b, c)) return null;
  const g = toGregorian(a, b, c);
  return `${g.gy}-${String(g.gm).padStart(2, "0")}-${String(g.gd).padStart(2, "0")}`;
}

const clockFormat = new Intl.DateTimeFormat("fa-IR", { hour: "2-digit", minute: "2-digit" });
const dayFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long" });
const fullFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric", month: "long", year: "numeric" });
export const clock = (s: string) => clockFormat.format(new Date(s));
export const fullDate = (s: string) => fullFormat.format(new Date(s));
export function day(s: string): string {
  const d = new Date(s), now = new Date();
  if (d.toDateString() === now.toDateString()) return "امروز";
  return d.toDateString() === new Date(now.getTime() - 864e5).toDateString() ? "دیروز" : dayFormat.format(d);
}
export const when = (s: string) => (day(s) === "امروز" ? clock(s) : day(s));
export const money = (amount: number, currency: string) => currency === "IRR" ? `${fa((amount / 10).toLocaleString("en"))} تومان` : `${fa((amount / 100).toFixed(2))} یورو`;
