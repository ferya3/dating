"use client";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, ArrowUp, Hourglass, ImagePlus, MoreHorizontal, ShieldAlert } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ask } from "@/components/dialog";
import { Avatar, Name } from "@/components/person";
import { Button, cx, Round, State } from "@/components/ui";
import { SafetySheet, useProblem } from "@/features/actions";
import { useEvents } from "@/hooks/realtime";
import { api, ApiError, errorText, media } from "@/services/api";
import { clock, day } from "@/services/fa";
import type { Message, Person } from "@/services/types";

type Page = { messages: Message[]; more: boolean; waiting: boolean };
type Out = { client_id: string; body: string; failed?: boolean };
const WARN: Record<string, string> = {
  money: "حرف پول یا اطلاعات بانکی است. به کسی که حضوری نمی‌شناسی پول نفرست؛ رایج‌ترین کلاهبرداری همین است.",
  link: "این پیام لینک دارد. اگر مطمئن نیستی بازش نکن و هیچ رمز یا کدی در آن وارد نکن.",
  contact: "پیشنهاد رفتن به پیام‌رسان دیگر است. تا نشناختی‌اش همین‌جا حرف بزن؛ بیرون از این‌جا گزارش و مسدود کردن کار نمی‌کند.",
  abuse: "اگر این پیام آزارت داد، از منوی بالا گزارشش کن.",
};

/** Without an id there is no conversation yet: the first message opens it. */
export function Chat({ id, person }: { id: string | null; person: Person }) {
  const router = useRouter();
  const client = useQueryClient();
  const problem = useProblem();
  const q = useInfiniteQuery({ queryKey: ["messages", id], initialPageParam: 0, queryFn: ({ pageParam }) => api<Page>("GET", `/conversations/${id}/messages${pageParam ? `?before=${pageParam}` : ""}`), getNextPageParam: (l) => (l.more ? l.messages.at(-1)!.id : undefined), enabled: !!id });
  const [text, setText] = useState("");
  const [out, setOut] = useState<Out[]>([]);
  const [typing, setTyping] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sending, setSending] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);
  const messages = q.data?.pages.flatMap((p) => p.messages) ?? [];
  const fresh = !id || (!!q.data && !messages.length);
  // One message, then it is their turn: the server keeps this rule, we only show it.
  const waiting = q.data?.pages[0].waiting ?? false;
  const locked = waiting || (fresh && out.some((o) => !o.failed));
  const newest = messages.find((m) => !m.mine)?.id;
  useEvents(useCallback((type, data) => { if (data.conversation_id !== id) return; if (type === "typing") setTyping(true); if (type === "message") setTyping(false); }, [id]));
  useEffect(() => { if (!typing) return; const t = setTimeout(() => setTyping(false), 4000); return () => clearTimeout(t); }, [typing]);
  useEffect(() => { if (newest) api("POST", `/conversations/${id}/read`).then(() => client.invalidateQueries({ queryKey: ["conversations"] })).catch(() => {}); }, [newest, id, client]);

  const deliver = async (o: Out, confirmed = false): Promise<void> => {
    setOut((x) => [...x.filter((y) => y.client_id !== o.client_id), { ...o, failed: false }]);
    const drop = () => setOut((x) => x.filter((y) => y.client_id !== o.client_id));
    try {
      const message = { body: o.body, client_id: o.client_id, confirmed };
      if (!id) {
        const r = await api<{ conversation_id: string }>("POST", `/people/${person.id}/messages`, message);
        client.setQueriesData<{ people: Person[] }>({ queryKey: ["discover"] }, (d) => d && { ...d, people: d.people.filter((p) => p.id !== person.id) });
        client.invalidateQueries({ queryKey: ["picks"] });
        await client.invalidateQueries({ queryKey: ["conversations"] });
        return router.replace(`/messages/${r.conversation_id}`);
      }
      await api("POST", `/conversations/${id}/messages`, message);
      await client.invalidateQueries({ queryKey: ["messages", id] }); drop(); client.invalidateQueries({ queryKey: ["conversations"] });
    } catch (e) {
      if (e instanceof ApiError && e.code === "confirm") { drop(); if (await ask("یک لحظه صبر کن", e.message, "با این حال بفرست", true)) return deliver(o, true); setText(o.body); return; }
      if (e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 429) { drop(); setText(o.body); problem(e); return; }
      setOut((x) => x.map((y) => (y.client_id === o.client_id ? { ...y, failed: true } : y)));
    }
  };
  const send = () => { const body = text.trim(); if (!body) return; setText(""); deliver({ client_id: crypto.randomUUID(), body }); };
  const image = async (f: File) => { setSending(true); const b = new FormData(); b.append("image", f); b.append("client_id", crypto.randomUUID()); try { await api("POST", `/conversations/${id}/images`, b); client.invalidateQueries({ queryKey: ["messages", id] }); } catch (e) { problem(e); } finally { setSending(false); } };
  const type = (v: string) => { setText(v); if (id && v && Date.now() - lastTyping.current > 3000) { lastTyping.current = Date.now(); api("POST", `/conversations/${id}/typing`).catch(() => {}); } };

  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col">
      <header className="flex items-center gap-3 border-b border-line py-3"><Round label="برگشت به پیام‌ها" icon={ArrowRight} size={42} className="border-transparent" onClick={() => router.push("/messages")} />
        <Link href={`/people/${person.id}`} className="flex min-w-0 grow items-center gap-3"><Avatar person={person} size={46} /><span className="min-w-0"><Name person={person} className="text-2xl leading-tight" /><span className="block h-5 text-xs text-accent" aria-live="polite">{typing && "در حال نوشتن…"}</span></span></Link>
        <Round label={`گزینه‌های ${person.name}`} icon={MoreHorizontal} size={42} onClick={() => setMenu(true)} /></header>
      <div className="no-bar flex grow flex-col-reverse gap-2.5 overflow-y-auto py-4">
        {[...out].reverse().map((o) => <button key={o.client_id} type="button" disabled={!o.failed} onClick={() => deliver(o)} className="max-w-[82%] self-start text-start opacity-70"><Bubble mine body={o.body} meta={o.failed ? "فرستاده نشد. برای تلاش دوباره بزن." : "در حال فرستادن…"} /></button>)}
        {messages.map((m, i) => { const older = messages[i + 1]; return <div key={m.id} className="grid gap-2.5">
          {(!older || day(older.created_at) !== day(m.created_at)) && <p className="py-2 text-center text-xs text-dim">{day(m.created_at)}</p>}
          <div className={cx("max-w-[82%]", m.mine ? "justify-self-start" : "justify-self-end")}><Bubble mine={m.mine} body={m.body} image={m.image} meta={`${clock(m.created_at)}${m.read ? " · دیده شد" : ""}`} /></div>
          {m.flags.filter((f) => WARN[f]).slice(0, 1).map((f) => <p key={f} className="flex gap-3 rounded-xl border border-alert/45 p-3.5 text-sm"><ShieldAlert className="mt-0.5 size-5 shrink-0 text-alert" aria-hidden />{WARN[f]}</p>)}</div>; })}
        {id && q.isPending && <State busy />}
        {q.hasNextPage && <Button tone="plain" busy={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>پیام‌های قبلی</Button>}
        {(!id || q.data) && !q.hasNextPage && <p className="mx-auto max-w-sm pt-4 pb-2 text-center text-sm text-dim">{fresh && <span className="mb-3 block">تا وقتی {person.name} جواب ندهد فقط همین یک پیام را می‌توانی بفرستی، پس شروع خوبی بنویس.</span>}پول، کد پیامک و عکس خصوصی نفرست. قرار اول را در جای عمومی بگذار.</p>}
      </div>
      {locked ? <p role="status" className="mt-2 mb-[calc(1rem+env(safe-area-inset-bottom))] flex items-center gap-3 rounded-2xl border border-accent/40 bg-coal px-4 py-3.5 text-sm"><Hourglass className="size-5 shrink-0 text-accent" aria-hidden />{waiting ? `پیامت رسید. وقتی ${person.name} جواب بدهد، دوباره می‌توانی بنویسی.` : "در حال فرستادن…"}</p> : <form onSubmit={(e) => { e.preventDefault(); send(); }} className="flex items-end gap-2 pt-2 pb-[calc(0.9rem+env(safe-area-inset-bottom))]">
        <Round label="فرستادن عکس" icon={ImagePlus} disabled={sending || !id} onClick={() => file.current?.click()} /><input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) image(f); }} />
        <textarea aria-label="پیام" placeholder="پیام…" rows={1} maxLength={2000} value={text} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); send(); } }} className="field-sizing-content max-h-36 min-h-12 grow resize-none rounded-2xl border border-line bg-coal px-4 py-2.5 outline-none placeholder:text-dim focus:border-accent" />
        <Round accent type="submit" label="فرستادن" icon={ArrowUp} disabled={!text.trim()} /></form>}
      <SafetySheet person={person} conversationId={id ?? undefined} open={menu} onClose={() => setMenu(false)} onGone={() => router.replace("/messages")} />
    </div>
  );
}

function Bubble({ mine, body, meta, image }: { mine?: boolean; body: string; meta: string; image?: string | null }) {
  const [shown, setShown] = useState(!!mine);
  return (
    <div className={cx("overflow-hidden rounded-2xl px-4 py-2.5", mine ? "rounded-ss-md red-fill" : "rounded-se-md border border-line bg-coal")}>
      {image && (shown ? <a href={media(image)} target="_blank" rel="noreferrer"><img src={media(image)} alt="عکس فرستاده‌شده" className="my-1 max-h-80 rounded-lg" /></a> /* eslint-disable-line @next/next/no-img-element */
        : <button type="button" onClick={() => setShown(true)} className="my-1 grid h-32 w-52 place-items-center rounded-lg bg-stone text-sm text-accent">عکس. برای دیدن بزن</button>)}
      {body && <p className="break-words whitespace-pre-wrap">{body}</p>}<p className={cx("text-[0.7rem]", mine ? "text-[#f0c9c6]" : "text-dim")}>{meta}</p></div>
  );
}
