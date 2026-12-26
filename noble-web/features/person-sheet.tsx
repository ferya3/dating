"use client";
import { Heart, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Details, Name, Photo, Where } from "@/components/person";
import { Button, Sheet } from "@/components/ui";
import type { Person } from "@/services/types";
import { LikeSheet, MatchSheet, useSwipe } from "./actions";

/** A profile opened from a grid. Someone who has already liked you is answered in one tap. */
export function PersonSheet({ person, onClose, onDone }: { person: Person | null; onClose: () => void; onDone: (id: string) => void }) {
  const router = useRouter();
  const [liking, setLiking] = useState<Person | null>(null);
  const { swipe, match, clear } = useSwipe((p) => { setLiking(null); onClose(); onDone(p.id); });
  return (
    <>
      <Sheet open={!!person && !liking} onClose={() => { if (!liking) onClose(); }} title={person?.name ?? ""}>{person && <>
        <div className="flex gap-3"><Button icon={Heart} className="grow" busy={swipe.isPending} onClick={() => (person.note !== undefined ? swipe.mutate({ person, kind: "like" }) : setLiking(person))}>{person.note !== undefined ? "من هم پسندیدم" : "پسندیدن"}</Button><Button tone="line" icon={X} disabled={swipe.isPending} onClick={() => swipe.mutate({ person, kind: "pass" })}>نه، ممنون</Button></div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl"><Photo url={person.photos[0]} alt={`عکس ${person.name}`} /><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black p-5 pt-16"><Name person={person} className="text-3xl" /><p className="text-cream/85"><Where person={person} /></p></div></div>
        {person.note && <p className="rounded-2xl bg-cream p-5 font-display text-2xl text-ink">{person.note}</p>}
        <Details person={person} onUpgrade={() => router.push("/premium")} /></>}</Sheet>
      <LikeSheet person={liking} onClose={() => setLiking(null)} busy={swipe.isPending} onSend={(note) => swipe.mutate({ person: liking!, kind: "like", note })} />
      <MatchSheet match={match} onClose={clear} />
    </>
  );
}
