"use client";
import { BadgeCheck, ChevronLeft, ChevronRight, Heart, MessageSquareText } from "lucide-react";
import { useRef, useState, type MouseEvent } from "react";
import { Photo } from "@/components/person";
import { cx, Round } from "@/components/ui";
import { usePlace } from "@/hooks/data";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";

type Actions = { onOpen: (p: Person) => void; onMessage: (p: Person) => void; onLike: (p: Person) => void; busy: boolean };

/** One card in the middle and its neighbours looking in from the sides. It goes round, so there is someone on both. */
export function Carousel({ people, ...actions }: { people: Person[] } & Actions) {
  const [turn, setTurn] = useState(0);
  const from = useRef<number | null>(null);
  const moved = useRef(false);
  const n = people.length, at = ((turn % n) + n) % n;
  const place = (i: number) => { const d = (i - at + n) % n; return d > n / 2 ? d - n : d; };
  const end = (x: number) => { if (from.current === null || n < 2) return; const dx = x - from.current; from.current = null; if (Math.abs(dx) > 40) { moved.current = true; setTurn(turn + (dx > 0 ? 1 : -1)); } };
  return (
    <div className="relative" role="group" aria-roledescription="carousel" aria-label="پروفایل‌های پیشنهادی">
      <div className="relative -mx-4 h-[max(25rem,calc(100dvh-20.6rem))] touch-pan-y overflow-hidden select-none sm:-mx-6 lg:mx-0 lg:h-[max(28rem,calc(100dvh-23.5rem))]"
        onPointerDown={(e) => { from.current = e.clientX; moved.current = false; }} onPointerUp={(e) => end(e.clientX)} onPointerCancel={() => { from.current = null; }} onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } }}>
        {people.map((p, i) => { const d = place(i); return (
          // Next is to the left, as one reads.
          <div key={p.id} inert={d !== 0} aria-hidden={d !== 0} className="absolute inset-y-0 left-1/2 w-[72%] max-w-[23rem] transition-[translate,opacity] duration-500 ease-out" style={{ translate: `calc(-50% - ${d} * (100% + 1.1rem))`, opacity: Math.abs(d) > 2 ? 0 : 1 }}>
            <Card p={p} on={d === 0} {...actions} /></div>); })}
      </div>
      {n > 1 && <><Round label="نفر قبلی" icon={ChevronRight} className="absolute start-2 top-1/2 -translate-y-1/2 max-lg:hidden" onClick={() => setTurn(turn - 1)} /><Round label="نفر بعدی" icon={ChevronLeft} className="absolute end-2 top-1/2 -translate-y-1/2 max-lg:hidden" onClick={() => setTurn(turn + 1)} /></>}
    </div>
  );
}

/** The photo is the card. Its sides turn the pages when there is more than one; the rest opens the profile. */
function Card({ p, on, onOpen, onMessage, onLike, busy }: { p: Person; on: boolean } & Actions) {
  const place = usePlace();
  const [at, setAt] = useState(0);
  const n = p.photos.length;
  // Onwards is to the left, as one reads.
  const tap = (e: MouseEvent<HTMLButtonElement>) => { const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width; if (n < 2 || e.detail === 0 || (x > 0.34 && x < 0.66)) return onOpen(p); setAt((at + (x < 0.5 ? 1 : n - 1)) % n); };
  return (
    <article className="relative h-full overflow-hidden rounded-t-[1.65rem] lg:rounded-b-[1.65rem]">
      <button type="button" aria-label={`دیدن پروفایل ${p.name}`} onClick={tap} className="absolute inset-0"><Photo url={p.photos[at] ?? p.photos[0]} alt="" className="pointer-events-none object-[50%_25%]" /></button>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgb(7_7_7/0.95),rgb(7_7_7/0.65)_32%,transparent_60%)]" />
      {n > 1 && <div aria-hidden className="pointer-events-none absolute inset-x-4 top-3 flex gap-1.5">{p.photos.map((_, i) => <span key={i} className={cx("h-1 grow rounded-full", i === at ? "bg-[#c4281f]" : "bg-white/45")} />)}</div>}
      <div className={cx("pointer-events-none absolute inset-x-4 bottom-24 flex items-end gap-3 transition-opacity duration-500 lg:bottom-5", !on && "opacity-35")}>
        <div className="min-w-0 grow leading-relaxed text-cream/85"><p className="flex items-center gap-1.5 text-[1.55rem] leading-snug text-cream"><span className="truncate">{p.name}، {fa(p.age)}<span className="text-sm"> ساله</span></span>{p.verified && <BadgeCheck className="size-5 shrink-0 fill-amber text-black" aria-label="هویت تأییدشده" />}</p>
          <p className="truncate text-sm">{place(p.city)}</p>{p.compatibility && <p className="text-sm">{fa(p.compatibility.score)}٪ سازگار با تو</p>}</div>
        <div className={cx("grid gap-3.5", on && "pointer-events-auto")}><Round label={`پسندیدن ${p.name}`} icon={Heart} size={52} disabled={busy} className="[&>svg]:fill-current" onClick={() => onLike(p)} /><Round label={`پیام، ${p.name}`} icon={MessageSquareText} size={52} onClick={() => onMessage(p)} /></div>
      </div>
    </article>
  );
}
