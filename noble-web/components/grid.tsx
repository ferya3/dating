"use client";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";
import { Name, Photo, Where } from "./person";

export function PeopleGrid({ people, onOpen }: { people: Person[]; onOpen: (p: Person) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">{people.map((p) => <li key={p.id}>
      <button type="button" onClick={() => onOpen(p)} aria-label={`دیدن پروفایل ${p.name}`} className="group relative block aspect-[3/4] w-full overflow-hidden rounded-2xl text-start">
        <Photo url={p.photos[0]} alt="" className="transition duration-500 group-hover:scale-[1.04]" /><span className="absolute inset-0 bg-gradient-to-t from-black via-black/15 via-60% to-transparent" />
        {p.compatibility && <span className="absolute end-3 top-3 rounded-full bg-black/75 px-2.5 py-0.5 text-sm font-bold text-gold">{fa(p.compatibility.score)}٪</span>}
        <span className="absolute inset-x-0 bottom-0 grid gap-1 p-4">{p.note && <span className="mb-1 line-clamp-3 w-fit rounded-xl bg-cream px-3 py-1.5 text-sm leading-relaxed text-ink">{p.note}</span>}<Name person={p} className="text-2xl" /><span className="truncate text-sm text-cream/80"><Where person={p} /></span></span>
      </button></li>)}</ul>
  );
}
