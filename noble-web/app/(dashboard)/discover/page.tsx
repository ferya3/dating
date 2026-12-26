"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, ChevronDown, MapPin, Search, SlidersHorizontal, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/person";
import { Button, cx, State, Wordmark } from "@/components/ui";
import { MatchSheet, useProblem, useSwipe } from "@/features/actions";
import { Carousel } from "@/features/carousel";
import { PersonSheet } from "@/features/person-sheet";
import { useCatalog, useConversations, useMe, useNews } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";

type Deck = { people: Person[]; likes_left: number | null; reason: string | null };

export default function Discover() {
  const router = useRouter();
  const client = useQueryClient();
  const problem = useProblem();
  const me = useMe().data!;
  const talks = useConversations().data ?? [];
  const news = useNews().data?.some((n) => !n.read_at);
  const deck = useQuery({ queryKey: ["discover"], queryFn: () => api<Deck>("GET", "/discover"), staleTime: Infinity });
  const [open, setOpen] = useState<Person | null>(null);
  const [passed, setPassed] = useState<Person | null>(null);
  const drop = (id: string) => client.setQueryData<Deck>(["discover"], (d) => d && { ...d, people: d.people.filter((p) => p.id !== id) });
  const { swipe, match, clear } = useSwipe((p, kind) => { drop(p.id); setPassed(kind === "pass" ? p : null); });
  const empty = deck.data?.people.length === 0 && !deck.data.reason;
  const { refetch } = deck;
  // The deck is a page of the best people; when it runs out there may be more.
  const [tried, setTried] = useState(false);
  useEffect(() => { if (empty && !tried) { setTried(true); refetch(); } else if (!empty && tried) setTried(false); }, [empty, tried, refetch]);
  useEffect(() => { if (!passed) return; const t = setTimeout(() => setPassed(null), 6000); return () => clearTimeout(t); }, [passed]);
  const undo = async () => { try { const r = await api<{ person: Person | null }>("POST", "/likes/rewind"); setPassed(null); if (r.person) client.setQueryData<Deck>(["discover"], (d) => d && { ...d, people: [r.person!, ...d.people] }); } catch (e) { problem(e); } };
  const icon = "relative grid size-11 place-items-center rounded-full text-gold hover:bg-gold/10";

  return (
    <>
      <header className="-mx-4 -mt-5 flex h-15 items-center border-b border-line/60 px-3 sm:-mx-6 lg:mx-0 lg:border-0">
        <span className="w-22" /><span className="grow text-center"><Wordmark className="text-[1.55rem] lg:hidden" /></span>
        <Link href="/search" aria-label="جست‌وجو" className={icon}><Search className="size-6" strokeWidth={1.7} /></Link>
        <Link href="/news" aria-label={news ? "اعلان‌ها، تازه دارد" : "اعلان‌ها"} className={icon}><Bell className="size-6" strokeWidth={1.7} />{news && <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-[#ff5a5f]" />}</Link>
      </header>
      {talks.length > 0 && <ul aria-label="گفتگوها" className="no-bar -mx-4 flex gap-4 overflow-x-auto px-4 pt-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">{talks.slice(0, 12).map((c) => <li key={c.id}><Link href={`/messages/${c.id}`} aria-label={`گفتگو با ${c.person.name}${c.unread ? `، ${fa(c.unread)} پیام نخوانده` : ""}`} className="grid justify-items-center gap-1">
        <span className={cx("relative rounded-full border-2 p-0.5", c.unread ? "border-gold" : "border-line")}><Avatar person={c.person} size={56} />{c.unread > 0 && <span className="gild absolute -end-1 -top-1 grid size-5 place-items-center rounded-full text-xs font-bold leading-none">{fa(c.unread)}</span>}</span><span className="max-w-18 truncate text-xs">{c.person.name}</span></Link></li>)}</ul>}
      <h1 className="sr-only">کشف</h1>
      <Wishes />
      {!me.photos.some((p) => p.status === "approved") && <p className="mb-2 rounded-2xl border border-gold/40 px-4 py-2 text-center text-sm">بعد از تأیید عکست، دیگران هم تو را می‌بینند. {!me.photos.length && <Link className="text-gold underline underline-offset-4" href="/profile/edit">گذاشتن عکس</Link>}</p>}
      {deck.isPending || (empty && deck.isFetching) ? <State busy /> : deck.isError ? <State title="بارگذاری نشد" note={errorText(deck.error)}><Button onClick={() => refetch()}>تلاش دوباره</Button></State>
        : deck.data.reason === "hidden" ? <State title="پروفایلت پنهان است" note="تا وقتی پنهانی، نه دیده می‌شوی و نه کسی را می‌بینی."><Button onClick={() => router.push("/settings")}>تنظیمات حریم خصوصی</Button></State>
          : empty ? <State title="فعلاً کس دیگری نیست" note="استان یا فیلترهایت را کمی بازتر کن، یا فردا دوباره سر بزن."><Button tone="line" onClick={() => router.push("/settings#filters")}>تغییر فیلترها</Button></State>
            : <Carousel people={deck.data.people} room={talks.length ? "21rem" : "14.75rem"} busy={swipe.isPending} onOpen={setOpen} onMessage={(p) => router.push(`/messages/with/${p.id}`)} onPass={(person) => swipe.mutate({ person, kind: "pass" })} onLike={(person) => swipe.mutate({ person, kind: "like" })} />}
      {deck.data?.likes_left != null && !empty && <p className="mt-3 text-center text-xs text-dim">امروز {fa(deck.data.likes_left)} پسند دیگر داری.</p>}
      {passed && <div role="status" className="rise fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md items-center justify-between rounded-2xl bg-stone py-1 ps-5 pe-1 shadow-xl lg:bottom-6"><span>از {passed.name} رد شدی.</span><Button tone="plain" icon={Undo2} className="text-gold" onClick={undo}>برگرداندن</Button></div>}
      <PersonSheet person={open} onClose={() => setOpen(null)} onDone={drop} />
      <MatchSheet match={match} onClose={clear} />
    </>
  );
}

/** What the deck is narrowed to. The province changes right here; the rest is one tap away. */
function Wishes() {
  const client = useQueryClient();
  const problem = useProblem();
  const provinces = useCatalog()?.provinces ?? [];
  const { seeking: _s, ...wish } = useMe().data!.preferences!;
  const save = useMutation({ mutationFn: (province: string | null) => api("PUT", "/preferences", { ...wish, province }), onSuccess: () => Promise.all(["me", "discover", "picks"].map((k) => client.invalidateQueries({ queryKey: [k] }))), onError: problem });
  const at = save.isPending ? save.variables : wish.province;
  const chip = "flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm transition";
  return (
    <div className="flex items-center gap-2 py-3 lg:mx-auto lg:w-full lg:max-w-[26rem]">
      <label className={cx(chip, "relative min-w-0 focus-within:border-gold", at ? "border-gold bg-gold/15 text-gold" : "border-line bg-coal hover:border-gold/60")}><MapPin className="size-4 shrink-0 text-gold" aria-hidden /><span className="truncate">{provinces.find((o) => o.id === at)?.label ?? "همه‌ی استان‌ها"}</span><ChevronDown className="size-4 shrink-0 text-dim" aria-hidden />
        <select aria-label="استان" disabled={save.isPending} value={at ?? ""} onChange={(e) => save.mutate(e.target.value || null)} className="absolute inset-0 cursor-pointer opacity-0"><option value="">همه‌ی استان‌ها</option>{provinces.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>
      <Link href="/settings#filters" className={cx(chip, "shrink-0 border-line bg-coal hover:border-gold/60")}>{fa(wish.age_min)} تا {fa(wish.age_max)} سال</Link>
      <Link href="/settings#filters" aria-label="فیلترها" className="ms-auto grid size-10 shrink-0 place-items-center rounded-full border border-line bg-coal hover:border-gold/60"><SlidersHorizontal className="size-[1.1rem]" /></Link>
    </div>
  );
}
