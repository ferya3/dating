"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, MapPin, Plus, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/person";
import { Button, cx, State } from "@/components/ui";
import { MatchSheet, SafetySheet, useProblem, useSwipe } from "@/features/actions";
import { Carousel } from "@/features/carousel";
import { PersonSheet } from "@/features/person-sheet";
import { NewStory, StoryViewer, type Reel } from "@/features/stories";
import { useCatalog, useConversations, useMe, useStories, type Deck } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";

const SORTS = [["all", "همه"], ["new", "تازه‌ها"], ["nearby", "نزدیک"], ["popular", "محبوب"]] as const;

export default function Discover() {
  const router = useRouter();
  const client = useQueryClient();
  const me = useMe().data!;
  const talks = useConversations().data ?? [];
  const stories = useStories().data;
  const [sort, setSort] = useState<string>("all");
  // The order is kept as it was when it was opened, while what has been seen changes behind it.
  const [reels, setReels] = useState<{ list: Reel[]; start: number } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [unsafe, setUnsafe] = useState<Person | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const shut = useCallback(() => setReels(null), []);
  const deck = useQuery({ queryKey: ["discover", sort], queryFn: () => api<Deck>("GET", `/discover?sort=${sort}`), staleTime: Infinity });
  const [open, setOpen] = useState<Person | null>(null);
  const drop = (id: string) => client.setQueriesData<Deck>({ queryKey: ["discover"] }, (d) => d && { ...d, people: d.people.filter((p) => p.id !== id) });
  const { swipe, match, clear } = useSwipe((p) => drop(p.id));
  const empty = deck.data?.people.length === 0 && !deck.data.reason;
  const { refetch } = deck;
  // The deck is a page of the best people; when it runs out there may be more.
  const [tried, setTried] = useState(false);
  useEffect(() => { if (empty && !tried) { setTried(true); refetch(); } else if (!empty && tried) setTried(false); }, [empty, tried, refetch]);
  const told = stories?.people ?? [], mine = stories?.mine ?? [];
  const talking = talks.filter((c) => !told.some((s) => s.person.id === c.person.id)).slice(0, 8);
  const near = (deck.data?.people ?? []).filter((p) => !told.some((s) => s.person.id === p.id)).slice(0, Math.max(0, 10 - told.length - talking.length));
  const face = "grid w-20 justify-items-center gap-1 text-[0.82rem]";
  const ring = (person: Pick<Person, "name" | "photos">, border: string, n = 0) => <><span className={cx("relative rounded-full border-2 p-[3px]", border)}><Avatar person={person} size={64} />{n > 0 && <span className="absolute -end-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-amber text-xs font-bold leading-none text-black">{fa(n)}</span>}</span><span className="max-w-18 truncate">{person.name}</span></>;

  return (
    <>
      <h1 className="sr-only">خانه</h1>
      <SearchBar />
      <ul aria-label="استوری‌ها، گفتگوها و پیشنهادها" className="no-bar -mx-4 mt-4 flex gap-1 overflow-x-auto px-2 sm:-mx-6 lg:mx-0">
        <li className="relative"><button type="button" aria-label={mine.length ? "دیدن استوری خودت" : "گذاشتن استوری"} onClick={() => mine.length ? setReels({ list: [{ stories: mine }], start: 0 }) : picker.current?.click()} className={face}>{ring({ name: "تو", photos: me.photos[0] ? [me.photos[0].url] : [] }, mine.length ? "border-red" : "border-transparent")}</button>
          <button type="button" aria-label="استوری تازه" onClick={() => picker.current?.click()} className="absolute end-0 top-11 grid size-9 place-items-center"><span className="grid size-6 place-items-center rounded-full border-2 border-black bg-red"><Plus className="size-3.5" strokeWidth={3} /></span></button></li>
        {told.map((s, i) => <li key={s.person.id}><button type="button" aria-label={`استوری ${s.person.name}${s.seen ? "، دیده‌ای" : "، تازه"}`} onClick={() => setReels({ list: told, start: i })} className={face}>{ring(s.person, s.seen ? "border-stone" : "border-amber")}</button></li>)}
        {talking.map((c) => <li key={c.id}><Link href={`/messages/${c.id}`} aria-label={`گفتگو با ${c.person.name}${c.unread ? `، ${fa(c.unread)} پیام نخوانده` : ""}`} className={face}>{ring(c.person, "border-red", c.unread)}</Link></li>)}
        {near.map((p) => <li key={p.id}><button type="button" aria-label={`دیدن پروفایل ${p.name}`} onClick={() => setOpen(p)} className={face}>{ring(p, "border-red")}</button></li>)}
      </ul>
      <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setFile(f); }} />
      <div role="group" aria-label="ترتیب" className="no-bar -mx-4 mt-3.5 mb-3 flex gap-2.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">{SORTS.map(([id, label]) => <button key={id} type="button" aria-pressed={id === sort} onClick={() => setSort(id)} className={cx("h-11 shrink-0 rounded-full px-5 text-sm transition", id === sort ? "bg-red" : "bg-stone hover:bg-line")}>{label}</button>)}</div>
      {!me.photos.some((p) => p.status === "approved") && <p className="mb-3 rounded-full bg-coal px-4 py-2 text-center text-sm">بعد از تأیید عکست، دیگران هم تو را می‌بینند. {!me.photos.length && <Link className="text-accent underline underline-offset-4" href="/profile/edit">گذاشتن عکس</Link>}</p>}
      {deck.isPending || (empty && deck.isFetching) ? <State busy /> : deck.isError ? <State title="بارگذاری نشد" note={errorText(deck.error)}><Button onClick={() => refetch()}>تلاش دوباره</Button></State>
        : deck.data.reason === "hidden" ? <State title="پروفایلت پنهان است" note="تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی."><Button onClick={() => router.push("/settings")}>تنظیمات حریم خصوصی</Button></State>
          : empty ? <State title="فعلاً کس دیگری نیست" note="استان یا فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن."><Button tone="line" onClick={() => router.push("/settings#filters")}>تغییر فیلترها</Button></State>
            : <Carousel key={sort} people={deck.data.people} busy={swipe.isPending} onOpen={setOpen} onMessage={(p) => router.push(`/messages/with/${p.id}`)} onLike={(person) => swipe.mutate({ person, kind: "like" })} />}
      <PersonSheet person={open} onClose={() => setOpen(null)} onDone={drop} />
      <MatchSheet match={match} onClose={clear} />
      <NewStory file={file} onClose={() => setFile(null)} />
      {reels && <StoryViewer reels={reels.list} start={reels.start} onClose={shut} onAdd={() => picker.current?.click()} onOpen={setOpen} onMessage={(p) => router.push(`/messages/with/${p.id}`)} onSafety={setUnsafe} />}
      {unsafe && <SafetySheet person={unsafe} open onClose={() => setUnsafe(null)} onGone={() => { drop(unsafe.id); client.invalidateQueries({ queryKey: ["stories"] }); }} />}
    </>
  );
}

/** Search, and what the deck is narrowed to. The province changes right here; the rest is one tap away. */
function SearchBar() {
  const client = useQueryClient();
  const problem = useProblem();
  const provinces = useCatalog()?.provinces ?? [];
  const { seeking: _s, ...wish } = useMe().data!.preferences!;
  const save = useMutation({ mutationFn: (province: string | null) => api("PUT", "/preferences", { ...wish, province }), onSuccess: () => Promise.all(["me", "discover", "picks"].map((k) => client.invalidateQueries({ queryKey: [k] }))), onError: problem });
  const at = save.isPending ? save.variables : wish.province;
  return (
    <div className="flex h-13.5 items-center rounded-full bg-stone pe-2">
      <Link href="/search" className="flex h-full grow items-center gap-3 rounded-full ps-4.5 text-sm text-[#d0cece]"><Search className="size-[1.35rem] text-cream" strokeWidth={2.4} aria-hidden />جست‌وجو</Link>
      <label className="relative flex h-full min-w-0 items-center gap-1 px-2 text-[0.82rem] focus-within:underline"><MapPin className="size-4 shrink-0 text-accent" aria-hidden /><span className="max-w-32 truncate">{provinces.find((o) => o.id === at)?.label ?? "همه‌ی استان‌ها"}</span><ChevronDown className="size-4 shrink-0" aria-hidden />
        <select aria-label="استان" disabled={save.isPending} value={at ?? ""} onChange={(e) => save.mutate(e.target.value || null)} className="absolute inset-0 cursor-pointer opacity-0"><option value="">همه‌ی استان‌ها</option>{provinces.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <Link href="/settings#filters" aria-label="فیلترها" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><SlidersHorizontal className="size-5" strokeWidth={2.2} /></Link>
    </div>
  );
}
