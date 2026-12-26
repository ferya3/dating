"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ChevronDown, Crown, EllipsisVertical, Heart, MapPin, Menu, Plus, RefreshCw, Search, Settings, SlidersHorizontal, Sparkles, Undo2, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/person";
import { Button, cx, Round, Sheet, State, Wordmark } from "@/components/ui";
import { MatchSheet, useProblem, useSwipe } from "@/features/actions";
import { Carousel } from "@/features/carousel";
import { PersonSheet } from "@/features/person-sheet";
import { useCatalog, useConversations, useLikes, useMe, useNews, usePlace } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { fa } from "@/services/fa";
import type { Me, Person } from "@/services/types";

type Deck = { people: Person[]; likes_left: number | null; reason: string | null };

const SORTS = [["all", "همه"], ["new", "تازه‌ها"], ["nearby", "نزدیک"], ["popular", "محبوب"]] as const;

export default function Discover() {
  const router = useRouter();
  const client = useQueryClient();
  const problem = useProblem();
  const me = useMe().data!;
  const talks = useConversations().data ?? [];
  const news = useNews().data?.some((n) => !n.read_at);
  const likes = useLikes().data?.total ?? 0;
  const [sort, setSort] = useState<string>("all");
  const [sheet, setSheet] = useState<"menu" | "more" | null>(null);
  const deck = useQuery({ queryKey: ["discover", sort], queryFn: () => api<Deck>("GET", `/discover?sort=${sort}`), staleTime: Infinity });
  const [open, setOpen] = useState<Person | null>(null);
  const drop = (id: string) => client.setQueriesData<Deck>({ queryKey: ["discover"] }, (d) => d && { ...d, people: d.people.filter((p) => p.id !== id) });
  const { swipe, match, clear } = useSwipe((p) => drop(p.id));
  const empty = deck.data?.people.length === 0 && !deck.data.reason;
  const { refetch } = deck;
  // The deck is a page of the best people; when it runs out there may be more.
  const [tried, setTried] = useState(false);
  useEffect(() => { if (empty && !tried) { setTried(true); refetch(); } else if (!empty && tried) setTried(false); }, [empty, tried, refetch]);
  const undo = async () => { try { const r = await api<{ person: Person | null }>("POST", "/likes/rewind"); setSheet(null); if (r.person) client.setQueriesData<Deck>({ queryKey: ["discover"] }, (d) => d && { ...d, people: [r.person!, ...d.people] }); } catch (e) { problem(e); } };
  const faces = [...talks.slice(0, 8).map((c) => ({ id: c.id, person: c.person, unread: c.unread })), ...(deck.data?.people ?? []).slice(0, Math.max(0, 10 - talks.length)).map((person) => ({ id: person.id, person, unread: -1 }))];
  const face = "grid w-20 justify-items-center gap-1 text-[0.82rem]";
  const dot = "absolute end-0.5 top-0.5 size-3 rounded-full border-2 border-black bg-accent";

  return (
    <>
      <header className="flex items-center gap-3.5">
        <span className="relative lg:hidden"><Round label={likes ? `منو، ${fa(likes)} پسند تازه` : "منو"} icon={Menu} onClick={() => setSheet("menu")} />{!!likes && <span className={dot} />}</span>
        <h1 className="grow text-[1.7rem] font-normal!">خانه</h1>
        <span className="relative"><Round label={news ? "بیشتر، اعلان تازه داری" : "بیشتر"} icon={EllipsisVertical} onClick={() => setSheet("more")} />{news && <span className={dot} />}</span>
      </header>
      <ul aria-label="گفتگوها و پیشنهادها" className="no-bar -mx-4 mt-4 flex gap-1 overflow-x-auto px-2 sm:-mx-6 lg:mx-0">
        <li><Link href="/profile/edit" aria-label="عکس‌ها و پروفایل خودت" className={face}><span className="relative p-[5px]"><Avatar person={{ name: "", photos: me.photos[0] ? [me.photos[0].url] : [] }} size={64} /><span className="absolute end-0.5 bottom-0.5 grid size-5 place-items-center rounded-full border-2 border-black bg-red"><Plus className="size-3" strokeWidth={3} /></span></span>تو</Link></li>
        {faces.map((f) => { const inner = <><span className={cx("relative rounded-full border-2 p-[3px]", f.unread > 0 ? "border-amber" : "border-red")}><Avatar person={f.person} size={64} />{f.unread > 0 && <span className="absolute -end-0.5 -top-0.5 grid size-5 place-items-center rounded-full bg-amber text-xs font-bold leading-none text-black">{fa(f.unread)}</span>}</span><span className="max-w-18 truncate">{f.person.name}</span></>;
          return <li key={f.id}>{f.unread < 0 ? <button type="button" aria-label={`دیدن پروفایل ${f.person.name}`} onClick={() => setOpen(f.person)} className={face}>{inner}</button> : <Link href={`/messages/${f.id}`} aria-label={`گفتگو با ${f.person.name}${f.unread ? `، ${fa(f.unread)} پیام نخوانده` : ""}`} className={face}>{inner}</Link>}</li>; })}
      </ul>
      <SearchBar />
      <div role="group" aria-label="ترتیب" className="no-bar -mx-4 mt-3.5 mb-3 flex gap-2.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">{SORTS.map(([id, label]) => <button key={id} type="button" aria-pressed={id === sort} onClick={() => setSort(id)} className={cx("h-11 shrink-0 rounded-full px-5 text-sm transition", id === sort ? "bg-red" : "bg-stone hover:bg-line")}>{label}</button>)}</div>
      {!me.photos.some((p) => p.status === "approved") && <p className="mb-3 rounded-full bg-coal px-4 py-2 text-center text-sm">بعد از تأیید عکست، دیگران هم تو را می‌بینند. {!me.photos.length && <Link className="text-accent underline underline-offset-4" href="/profile/edit">گذاشتن عکس</Link>}</p>}
      {deck.isPending || (empty && deck.isFetching) ? <State busy /> : deck.isError ? <State title="بارگذاری نشد" note={errorText(deck.error)}><Button onClick={() => refetch()}>تلاش دوباره</Button></State>
        : deck.data.reason === "hidden" ? <State title="پروفایلت پنهان است" note="تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی."><Button onClick={() => router.push("/settings")}>تنظیمات حریم خصوصی</Button></State>
          : empty ? <State title="فعلاً کس دیگری نیست" note="استان یا فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن."><Button tone="line" onClick={() => router.push("/settings#filters")}>تغییر فیلترها</Button></State>
            : <Carousel key={sort} people={deck.data.people} busy={swipe.isPending} onOpen={setOpen} onMessage={(p) => router.push(`/messages/with/${p.id}`)} onLike={(person) => swipe.mutate({ person, kind: "like" })} />}
      <PersonSheet person={open} onClose={() => setOpen(null)} onDone={drop} />
      <MatchSheet match={match} onClose={clear} />
      <Drawer open={sheet === "menu"} onClose={() => setSheet(null)} me={me} likes={likes} />
      <Sheet open={sheet === "more"} onClose={() => setSheet(null)} title="بیشتر"><div className="grid gap-2.5">
        <Button tone="line" icon={Bell} onClick={() => router.push("/news")}>{news ? "اعلان‌ها (تازه دارد)" : "اعلان‌ها"}</Button>
        <Button tone="line" icon={SlidersHorizontal} onClick={() => router.push("/settings#filters")}>چه کسی را نشانم بده</Button>
        <Button tone="line" icon={Undo2} onClick={undo}>برگرداندن آخرین نفری که رد کردم</Button>
        <Button tone="line" icon={RefreshCw} onClick={() => { setSheet(null); refetch(); }}>تازه کردن پیشنهادها</Button></div></Sheet>
    </>
  );
}

/** Everything that is not one of the three places in the bar. */
function Drawer({ open, onClose, me, likes }: { open: boolean; onClose: () => void; me: Me; likes: number }) {
  const ref = useRef<HTMLDialogElement>(null);
  const place = usePlace();
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  const rows: [string, string, LucideIcon, number?][] = [["/profile", "پروفایل من", UserRound], ["/likes", "علاقه‌ها", Heart, likes], ["/compatibility", "سازگاری", Sparkles], ["/news", "اعلان‌ها", Bell], ["/premium", "NOBLE Premium", Crown], ["/settings", "تنظیمات و حریم خصوصی", Settings]];
  return (
    <dialog ref={ref} aria-label="منو" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="m-0 h-dvh max-h-none w-75 rounded-e-[1.9rem] bg-[#141415] text-cream backdrop:bg-black/70">
      {open && <div className="flex min-h-full flex-col p-3.5 pt-7"><div className="mb-5 flex items-center gap-3.5 px-3"><Avatar person={{ name: "", photos: me.photos[0] ? [me.photos[0].url] : [] }} size={62} /><div className="min-w-0"><p className="truncate text-lg font-bold">{me.profile!.name}، {fa(me.age!)}</p><p className="truncate text-sm text-dim">{place(me.profile!.city_id)}</p></div></div>
        {rows.map(([href, label, Icon, n]) => <Link key={href} href={href} className="flex items-center gap-4 rounded-2xl px-3 py-3.5 hover:bg-coal"><Icon className="size-[1.35rem]" strokeWidth={1.8} aria-hidden /><span className="grow">{label}</span>{!!n && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red px-1.5 text-xs font-bold leading-none">{fa(n)}</span>}</Link>)}
        <p className="mt-auto pt-6 text-center"><Wordmark className="text-lg" /></p></div>}
    </dialog>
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
    <div className="mt-3 flex h-13.5 items-center rounded-full bg-stone pe-2">
      <Link href="/search" className="flex h-full grow items-center gap-3 rounded-full ps-4.5 text-sm text-[#d0cece]"><Search className="size-[1.35rem] text-cream" strokeWidth={2.4} aria-hidden />جست‌وجو</Link>
      <label className="relative flex h-full min-w-0 items-center gap-1 px-2 text-[0.82rem] focus-within:underline"><MapPin className="size-4 shrink-0 text-accent" aria-hidden /><span className="max-w-32 truncate">{provinces.find((o) => o.id === at)?.label ?? "همه‌ی استان‌ها"}</span><ChevronDown className="size-4 shrink-0" aria-hidden />
        <select aria-label="استان" disabled={save.isPending} value={at ?? ""} onChange={(e) => save.mutate(e.target.value || null)} className="absolute inset-0 cursor-pointer opacity-0"><option value="">همه‌ی استان‌ها</option>{provinces.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <Link href="/settings#filters" aria-label="فیلترها" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10"><SlidersHorizontal className="size-5" strokeWidth={2.2} /></Link>
    </div>
  );
}
