"use client";
import { Heart, MessageCircle, MoreHorizontal, ThumbsDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Details, Name, Photo, Where } from "@/components/person";
import { Button, Round, Sheet } from "@/components/ui";
import type { Person } from "@/services/types";
import { LikeSheet, MatchSheet, SafetySheet, useSwipe } from "./actions";

/** A profile opened from a grid. Someone who has already liked you is answered in one tap. */
export function PersonSheet({ person, onClose, onDone }: { person: Person | null; onClose: () => void; onDone: (id: string) => void }) {
  const router = useRouter();
  const [liking, setLiking] = useState<Person | null>(null);
  const [menu, setMenu] = useState<Person | null>(null);
  const { swipe, match, clear } = useSwipe((p) => { setLiking(null); onClose(); onDone(p.id); });
  return (
    <>
      <Sheet open={!!person && !liking} onClose={() => { if (!liking) onClose(); }} title={person?.name ?? ""}>{person && <>
        <div className="flex gap-2.5"><Button icon={MessageCircle} className="grow basis-0" onClick={() => { onClose(); router.push(`/messages/with/${person.id}`); }}>پیام</Button><Button tone="line" icon={Heart} className="grow basis-0" busy={swipe.isPending} onClick={() => (person.note !== undefined ? swipe.mutate({ person, kind: "like" }) : setLiking(person))}>{person.note !== undefined ? "من هم" : "پسندیدن"}</Button><Round label={`رد شدن از ${person.name}`} icon={ThumbsDown} disabled={swipe.isPending} onClick={() => swipe.mutate({ person, kind: "pass" })} /></div>
        <div className="relative aspect-[4/5] overflow-hidden rounded-2xl"><Photo url={person.photos[0]} alt={`عکس ${person.name}`} /><Round label={`گزینه‌های ${person.name}`} icon={MoreHorizontal} size={42} className="absolute end-3 top-3" onClick={() => { setMenu(person); onClose(); }} /><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black p-5 pt-16"><Name person={person} className="text-3xl" /><p className="text-cream/85"><Where person={person} /></p></div></div>
        {person.note && <p className="rounded-2xl quote p-5 font-display text-2xl">{person.note}</p>}
        <Details person={person} onUpgrade={() => router.push("/premium")} /></>}</Sheet>
      <LikeSheet person={liking} onClose={() => setLiking(null)} busy={swipe.isPending} onSend={(note) => swipe.mutate({ person: liking!, kind: "like", note })} />
      {menu && <SafetySheet person={menu} open onClose={() => setMenu(null)} onGone={() => onDone(menu.id)} />}
      <MatchSheet match={match} onClose={clear} />
    </>
  );
}
