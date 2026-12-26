"use client";
import { BadgeCheck, Baby, Briefcase, Cigarette, GraduationCap, HeartHandshake, Lock, Ruler, type LucideIcon } from "lucide-react";
import { useCatalog, useLabel, usePlace } from "@/hooks/data";
import { media } from "@/services/api";
import { fa } from "@/services/fa";
import type { Compatibility, Part, Person } from "@/services/types";
import { cx, Tag } from "./ui";

export const Photo = ({ url, alt, className, onLoad, onError }: { url?: string; alt: string; className?: string; onLoad?: () => void; onError?: () => void }) =>
  // eslint-disable-next-line @next/next/no-img-element -- signed, private pictures must not pass through a shared image cache
  url ? <img src={media(url)} alt={alt} onLoad={onLoad} onError={onError} className={cx("size-full bg-stone object-cover", className)} /> : <div className={cx("size-full bg-stone", className)} />;
export const Avatar = ({ person, size = 56 }: { person: Pick<Person, "name" | "photos">; size?: number }) => <span className="block shrink-0 overflow-hidden rounded-full border border-accent/40" style={{ width: size, height: size }}><Photo url={person.photos[0]} alt="" /></span>;

export function Name({ person, className }: { person: Person; className?: string }) {
  return <span className={cx("flex items-center gap-2 font-display font-semibold", className)}><span className="truncate">{person.name}، {fa(person.age)}</span>{person.verified && <BadgeCheck className="size-[0.8em] shrink-0 text-amber" aria-label="هویت تأییدشده" />}</span>;
}
export function Where({ person }: { person: Person }) {
  const label = useLabel();
  const place = usePlace();
  return <>{[place(person.city), person.distance_km ? `حدود ${fa(person.distance_km)} کیلومتر` : null, label("intents", person.intent)].filter(Boolean).join(" · ")}</>;
}

/** The number, inside a ring filled to the same amount. */
export function Score({ value, size = 64 }: { value: number; size?: number }) {
  const r = 28, c = 2 * Math.PI * r;
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} role="img" aria-label={`سازگاری ${fa(value)} از صد`}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90"><circle cx="32" cy="32" r={r} fill="rgb(7 7 7 / 0.7)" stroke="var(--color-line)" strokeWidth="3" /><circle cx="32" cy="32" r={r} fill="none" stroke="var(--color-accent)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(c * value) / 100} ${c}`} /></svg>
      <span className="relative font-bold" style={{ fontSize: size * 0.27 }}>{fa(value)}٪</span>
    </span>
  );
}
export const PARTS: Record<Part, string> = { goals: "هدف رابطه", interests: "علاقه‌های مشترک", values: "ارزش‌ها و شخصیت", distance: "فاصله", lifestyle: "سبک زندگی", age: "سن دلخواه" };
export function Breakdown({ data, onUpgrade }: { data: Compatibility; onUpgrade?: () => void }) {
  const weights = useCatalog()?.weights;
  if (!data.parts) return <button type="button" onClick={onUpgrade} className="flex w-full items-center gap-3 rounded-xl border border-accent/40 p-4 text-start hover:bg-accent/5"><Lock className="size-5 shrink-0 text-accent" aria-hidden /><span>جزئیات این عدد با اشتراک ویژه باز می‌شود.</span></button>;
  return (
    <dl className="grid gap-3">{(Object.keys(PARTS) as Part[]).map((k) => { const v = data.parts![k]; return (
      <div key={k} className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm"><dt>{PARTS[k]} <span className="text-dim">({fa(weights?.[k] ?? 0)}٪ از امتیاز)</span></dt><dd className={v === null ? "text-dim" : "text-accent"}>{v === null ? "اطلاعات کافی نیست" : `${fa(v)}٪`}</dd>
        <div className="col-span-2 h-1 rounded-full bg-stone"><div className="h-full rounded-full bg-accent" style={{ width: `${v ?? 0}%` }} /></div></div>); })}
    </dl>
  );
}

/** Everything below the first photo. People's own words sit on cream, facts stay on black. */
export function Details({ person: p, onUpgrade }: { person: Person; onUpgrade?: () => void }) {
  const label = useLabel();
  const facts = ([[Briefcase, p.job], [GraduationCap, label("education", p.education)], [Ruler, p.height ? `${fa(p.height)} سانتی‌متر` : ""], [HeartHandshake, label("marital", p.marital)], [Baby, label("children", p.children)], [Cigarette, label("smoking", p.smoking)]] as [LucideIcon, string][]).filter(([, v]) => v);
  const shared = p.compatibility?.shared ?? [];
  return (
    <div className="grid gap-7">
      {p.bio && <p className="font-display text-2xl leading-relaxed">{p.bio}</p>}
      {facts.length > 0 && <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">{facts.map(([Icon, v], i) => <li key={i} className="flex items-center gap-3"><Icon className="size-[1.1rem] shrink-0 text-accent" aria-hidden />{v}</li>)}</ul>}
      {p.prompts.map((x) => <figure key={x.id} className="rounded-2xl quote p-6"><figcaption className="text-sm text-accent">{label("prompts", x.id)}</figcaption><blockquote className="mt-1 font-display text-[1.7rem] font-semibold leading-snug">{x.answer}</blockquote></figure>)}
      {p.photos.slice(1).map((u, i) => <div key={u} className="aspect-[4/5] overflow-hidden rounded-2xl"><Photo url={u} alt={`عکس ${fa(i + 2)} از ${p.name}`} /></div>)}
      {p.interests.length > 0 && <div className="flex flex-wrap gap-2">{[...p.interests].sort((a, b) => Number(shared.includes(b)) - Number(shared.includes(a))).map((i) => <Tag key={i} accent={shared.includes(i)}>{label("interests", i)}</Tag>)}</div>}
      {p.compatibility && <section className="grid gap-4 border-t border-line pt-6"><div className="flex items-center gap-4"><Score value={p.compatibility.score} /><h2 className="text-2xl">چقدر به هم می‌آیید</h2></div><Breakdown data={p.compatibility} onUpgrade={onUpgrade} /></section>}
    </div>
  );
}
