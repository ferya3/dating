"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Heart, Lock, MoreHorizontal, Search, SlidersHorizontal, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Details, Name, Photo, Score, Where } from "@/components/person";
import { Button, Round, State } from "@/components/ui";
import { LikeSheet, MatchSheet, SafetySheet, useProblem, useSwipe } from "@/features/actions";
import { useMe } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";

type Deck = { people: Person[]; likes_left: number | null; reason: string | null };

export default function Discover() {
  const router = useRouter();
  const client = useQueryClient();
  const problem = useProblem();
  const me = useMe().data!;
  const deck = useQuery({ queryKey: ["discover"], queryFn: () => api<Deck>("GET", "/discover"), staleTime: Infinity });
  const [liking, setLiking] = useState<Person | null>(null);
  const [menu, setMenu] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const person = deck.data?.people[0];
  const drop = (id: string) => client.setQueryData<Deck>(["discover"], (d) => d && { ...d, people: d.people.filter((p) => p.id !== id) });
  const { swipe, match, clear } = useSwipe((p, kind) => { drop(p.id); setLiking(null); setCanUndo(kind === "pass"); window.scrollTo({ top: 0 }); });
  const empty = deck.data?.people.length === 0 && !deck.data.reason;
  const { refetch } = deck;
  // The deck is a page of the best people; when it runs out there may be more.
  const [tried, setTried] = useState(false);
  useEffect(() => { if (empty && !tried) { setTried(true); refetch(); } else if (!empty && tried) setTried(false); }, [empty, tried, refetch]);
  const undo = async () => { try { const r = await api<{ person: Person | null }>("POST", "/likes/rewind"); setCanUndo(false); if (r.person) client.setQueryData<Deck>(["discover"], (d) => d && { ...d, people: [{ ...r.person!, compatibility: undefined }, ...d.people] }); } catch (e) { problem(e); } };
  const approved = me.photos.some((p) => p.status === "approved");

  return (
    <>
      <header className="mb-4 flex items-center gap-2"><h1 className="grow text-4xl">کشف</h1><Link href="/search" aria-label="جست‌وجو" className="grid size-12 place-items-center rounded-full border border-line hover:border-gold/60"><Search className="size-5" /></Link><Link href="/settings#filters" aria-label="فیلترها" className="grid size-12 place-items-center rounded-full border border-line hover:border-gold/60"><SlidersHorizontal className="size-5" /></Link></header>
      {!approved && <p className="mb-4 rounded-xl border border-gold/40 px-4 py-3 text-sm">تا دست‌کم یک عکس تأییدشده نداشته باشی، به دیگران نشان داده نمی‌شوی. {!me.photos.length && <Link className="text-gold underline underline-offset-4" href="/profile/edit">گذاشتن عکس</Link>}</p>}
      {deck.isPending || (empty && deck.isFetching) ? <State busy /> : deck.isError ? <State title="بارگذاری نشد" note={errorText(deck.error)}><Button onClick={() => refetch()}>تلاش دوباره</Button></State>
        : deck.data.reason === "hidden" ? <State title="پروفایلت پنهان است" note="تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی."><Button onClick={() => router.push("/settings")}>تنظیمات حریم خصوصی</Button></State>
          : !person ? <State title="فعلاً کس دیگری نیست" note="فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن."><Button tone="line" onClick={() => router.push("/settings#filters")}>تغییر فیلترها</Button></State>
            : <article key={person.id} className="rise lg:grid lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start lg:gap-10">
              <div className="lg:sticky lg:top-9">
                <div className="relative aspect-[4/5] max-h-[calc(100dvh-13rem)] w-full overflow-hidden rounded-3xl max-lg:min-h-96 lg:max-h-[calc(100dvh-11rem)]">
                  <Photo url={person.photos[0]} alt={`عکس ${person.name}`} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 via-55% to-transparent" />
                  <Round label={`گزینه‌های ${person.name}`} icon={MoreHorizontal} size={44} className="absolute end-4 top-4" onClick={() => setMenu(true)} />
                  {person.blurred && <span className="absolute start-4 top-4 flex items-center gap-2 rounded-full bg-black/75 px-3 py-1.5 text-sm"><Lock className="size-4 text-gold" aria-hidden />عکس‌ها بعد از آشنایی باز می‌شوند</span>}
                  <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-6"><div className="min-w-0 grow"><Name person={person} className="text-4xl" /><p className="mt-1 text-cream/85"><Where person={person} /></p></div>{person.compatibility && <Score value={person.compatibility.score} size={72} />}</div>
                </div>
                <div className="sticky bottom-24 z-10 mt-4 flex items-center justify-center gap-5 max-lg:hidden">{controls()}</div>
              </div>
              <div className="px-1 pt-7 pb-28 lg:py-2"><Details person={person} onUpgrade={() => router.push("/premium")} /></div>
            </article>}
      {/* Outside the card: its entrance animation would otherwise anchor this to the card. */}
      {person && <div className="fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-10 flex items-center justify-center gap-5 bg-gradient-to-t from-black via-black/90 via-60% to-transparent pt-10 pb-3 lg:hidden">{controls()}</div>}
      {deck.data?.likes_left != null && person && <p className="mt-2 text-center text-sm text-dim max-lg:hidden">امروز {fa(deck.data.likes_left)} پسند دیگر داری.</p>}
      <LikeSheet person={liking} onClose={() => setLiking(null)} busy={swipe.isPending} onSend={(note) => swipe.mutate({ person: liking!, kind: "like", note })} />
      <MatchSheet match={match} onClose={clear} />
      {person && <SafetySheet person={person} open={menu} onClose={() => setMenu(false)} onGone={() => drop(person.id)} />}
    </>
  );
  function controls() {
    return <><Round label={`رد شدن از ${person!.name}`} icon={X} size={60} disabled={swipe.isPending} onClick={() => swipe.mutate({ person: person!, kind: "pass" })} /><Round label="برگرداندن نفر قبلی" icon={Undo2} size={46} disabled={!canUndo} onClick={undo} /><Round gold label={`پسندیدن ${person!.name}`} icon={Heart} size={68} disabled={swipe.isPending} onClick={() => setLiking(person!)} /></>;
  }
}
