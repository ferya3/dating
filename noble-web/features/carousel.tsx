"use client";
import { ChevronLeft, ChevronRight, Heart, MessageCircle, X } from "lucide-react";
import { useRef, useState, type CSSProperties } from "react";
import { Name, Photo, Score } from "@/components/person";
import { Button, cx, Round } from "@/components/ui";
import { useLabel, usePlace } from "@/hooks/data";
import type { Person } from "@/services/types";

type Actions = { onOpen: (p: Person) => void; onMessage: (p: Person) => void; onPass: (p: Person) => void; onLike: (p: Person) => void; busy: boolean };

/** [room] is the height of everything else on the page, so that the card fills the rest.
 * One card in the middle and its neighbours looking in from the sides. It goes round, so there is someone on both. */
export function Carousel({ people, room, ...actions }: { people: Person[]; room: string } & Actions) {
  const [turn, setTurn] = useState(0);
  const from = useRef<number | null>(null);
  const moved = useRef(false);
  const n = people.length, at = ((turn % n) + n) % n;
  const place = (i: number) => { const d = (i - at + n) % n; return d > n / 2 ? d - n : d; };
  const end = (x: number) => { if (from.current === null || n < 2) return; const dx = x - from.current; from.current = null; if (Math.abs(dx) > 40) { moved.current = true; setTurn(turn + (dx > 0 ? 1 : -1)); } };
  return (
    <div className="relative" role="group" aria-roledescription="carousel" aria-label="پروفایل‌های پیشنهادی">
      <div style={{ "--room": room } as CSSProperties} className="relative -mx-4 h-[max(26rem,calc(100dvh-var(--room)))] max-h-[44rem] touch-pan-y overflow-hidden select-none sm:-mx-6 lg:mx-0 lg:h-[36rem]"
        onPointerDown={(e) => { from.current = e.clientX; moved.current = false; }} onPointerUp={(e) => end(e.clientX)} onPointerCancel={() => { from.current = null; }} onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } }}>
        {people.map((p, i) => { const d = place(i); return (
          // Next is to the left, as one reads.
          <div key={p.id} inert={d !== 0} aria-hidden={d !== 0} className="absolute inset-y-1 left-1/2 w-[86%] max-w-[26rem] transition-[translate,scale,opacity] duration-500 ease-out" style={{ translate: `calc(-50% - ${d} * (100% + 0.75rem))`, scale: d === 0 ? "1" : "1 0.93", opacity: Math.abs(d) > 2 ? 0 : 1 }}>
            <Card p={p} on={d === 0} {...actions} /></div>); })}
      </div>
      {n > 1 && <><Round label="نفر قبلی" icon={ChevronRight} className="absolute start-2 top-1/2 -translate-y-1/2 max-lg:hidden" onClick={() => setTurn(turn - 1)} /><Round label="نفر بعدی" icon={ChevronLeft} className="absolute end-2 top-1/2 -translate-y-1/2 max-lg:hidden" onClick={() => setTurn(turn + 1)} /></>}
    </div>
  );
}

/** The photo is the card. Everything else lies on it, dark enough below to be read on any picture. */
function Card({ p, on, onOpen, onMessage, onPass, onLike, busy }: { p: Person; on: boolean } & Actions) {
  const label = useLabel();
  const place = usePlace();
  const shared = p.compatibility?.shared ?? [];
  const interests = [...shared, ...p.interests.filter((i) => !shared.includes(i))].slice(0, 3);
  const glass = "rounded-full border bg-[#141618]/60 px-3 py-1 backdrop-blur-sm";
  return (
    <article className={cx("relative h-full overflow-hidden rounded-[1.75rem] border transition duration-500", on ? "border-gold/75 shadow-[0_12px_34px_rgb(0_0_0/0.5)]" : "border-transparent")}>
      <button type="button" aria-label={`دیدن پروفایل ${p.name}`} onClick={() => onOpen(p)} className="absolute inset-0"><Photo url={p.photos[0]} alt="" className="pointer-events-none object-[50%_25%]" /></button>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgb(16_18_20/0.98),rgb(16_18_20/0.88)_32%,transparent_66%)]" />
      <span className={cx(glass, "pointer-events-none absolute start-3.5 top-3.5 flex items-center gap-2 border-white/20 text-[0.82rem]")}>{p.recently_active && <span className="size-2 rounded-full bg-[#7ed08a]" />}{label("intents", p.intent)}</span>
      {p.compatibility && <span className="pointer-events-none absolute end-3 top-3"><Score value={p.compatibility.score} size={58} /></span>}
      <div className="pointer-events-none absolute inset-x-[1.1rem] bottom-[1.1rem]">
        <Name person={p} className="text-[1.75rem] leading-snug" />
        <p className="truncate text-sm text-[#e8cb87]">{[p.job, place(p.city)].filter(Boolean).join(" · ")}</p>
        {p.bio && <p className="truncate text-sm text-cream/90">{p.bio}</p>}
        <ul className="mt-2.5 flex h-8 flex-wrap gap-x-1.5 gap-y-3 overflow-hidden">{interests.map((i) => <li key={i} className={cx(glass, "text-[0.78rem] leading-5", shared.includes(i) ? "border-gold/80" : "border-white/20")}>{label("interests", i)}</li>)}</ul>
        <div className={cx("mt-4 flex items-center gap-3", on && "pointer-events-auto")}><Round label={`رد شدن از ${p.name}`} icon={X} size={54} disabled={busy} onClick={() => onPass(p)} /><Button icon={MessageCircle} className="grow" onClick={() => onMessage(p)}>پیام</Button><Round label={`پسندیدن ${p.name}`} icon={Heart} size={54} disabled={busy} className="text-gold [&>svg]:fill-current" onClick={() => onLike(p)} /></div>
      </div>
    </article>
  );
}
