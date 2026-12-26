"use client";
import { ChevronLeft, ChevronRight, MapPin, Shapes, X } from "lucide-react";
import { useRef, useState } from "react";
import { Name, Photo, Score } from "@/components/person";
import { cx, Round } from "@/components/ui";
import { useLabel } from "@/hooks/data";
import type { Person } from "@/services/types";

type Actions = { onOpen: (p: Person) => void; onMessage: (p: Person) => void; onPass: (p: Person) => void; busy: boolean };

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
      <div className="relative -mx-4 h-[max(25rem,calc(100dvh-26.5rem))] max-h-[36rem] touch-pan-y overflow-hidden select-none sm:-mx-6 lg:mx-0 lg:h-[32rem]"
        onPointerDown={(e) => { from.current = e.clientX; moved.current = false; }} onPointerUp={(e) => end(e.clientX)} onPointerCancel={() => { from.current = null; }} onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } }}>
        {people.map((p, i) => { const d = place(i); return (
          // Next is to the left, as one reads.
          <div key={p.id} inert={d !== 0} aria-hidden={d !== 0} className="absolute inset-y-1 left-1/2 w-[72%] max-w-[21rem] transition-[translate,scale,opacity] duration-500 ease-out" style={{ translate: `calc(-50% - ${d} * (100% + 0.6rem))`, scale: d === 0 ? "1" : "1 0.88", opacity: Math.abs(d) > 2 ? 0 : 1 }}>
            <Card p={p} on={d === 0} {...actions} /></div>); })}
      </div>
      {n > 1 && <><Round label="نفر قبلی" icon={ChevronRight} className="absolute start-2 top-1/2 -translate-y-1/2 max-lg:hidden" onClick={() => setTurn(turn - 1)} /><Round label="نفر بعدی" icon={ChevronLeft} className="absolute end-2 top-1/2 -translate-y-1/2 max-lg:hidden" onClick={() => setTurn(turn + 1)} /></>}
    </div>
  );
}

function Card({ p, on, onOpen, onMessage, onPass, busy }: { p: Person; on: boolean } & Actions) {
  const label = useLabel();
  const shared = p.compatibility?.shared ?? [];
  const interests = [...shared, ...p.interests.filter((i) => !shared.includes(i))].slice(0, 3).map((i) => label("interests", i)).join("، ");
  return (
    <article className={cx("flex h-full flex-col overflow-hidden rounded-[1.4rem] border-[1.5px] transition-colors duration-500", on ? "border-gold bg-coal shadow-[0_14px_34px_rgb(0_0_0/0.45)]" : "border-transparent bg-[#25292c]")}>
      <div className="relative min-h-0 grow"><button type="button" aria-label={`عکس ${p.name}`} onClick={() => onOpen(p)} className="absolute inset-0"><Photo url={p.photos[0]} alt="" className="pointer-events-none object-[50%_25%]" /></button>
        {on && <Round label={`رد شدن از ${p.name}`} icon={X} size={38} disabled={busy} className="absolute start-2.5 top-2.5 bg-black/70" onClick={() => onPass(p)} />}</div>
      <div className="relative grid grid-cols-1 gap-1 px-[1.15rem] pt-2.5 pb-4">
        {p.compatibility && <span className="absolute -top-8 end-4"><Score value={p.compatibility.score} size={62} /></span>}
        <Name person={p} className={cx("text-2xl", p.compatibility && "pe-[4.2rem]")} />
        {p.job && <p className="truncate text-sm text-gold">{p.job}</p>}
        <p className="flex min-w-0 items-center gap-1.5 text-[0.82rem] text-[#cdb27a]"><MapPin className="size-4 shrink-0 text-gold" aria-hidden />{label("cities", p.city)}<Shapes className="ms-2 size-4 shrink-0 text-gold" aria-hidden /><span className="truncate">{interests}</span></p>
        {p.bio && <p className="line-clamp-2 text-sm leading-relaxed text-cream/85">{p.bio}</p>}
        <div className="mt-2.5 grid grid-cols-[11fr_9fr] gap-2.5"><button type="button" onClick={() => onOpen(p)} className="gild min-h-11 rounded-full text-sm font-bold hover:brightness-110">دیدن پروفایل</button><button type="button" onClick={() => onMessage(p)} className="min-h-11 rounded-full border border-gold text-sm font-bold text-gold hover:bg-gold/10">پیام</button></div>
      </div>
    </article>
  );
}
