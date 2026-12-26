"use client";
import { useQueryClient } from "@tanstack/react-query";
import { EllipsisVertical, Eye, MessageSquareText, Plus, Trash2, UserRound, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { ask } from "@/components/dialog";
import { Avatar, Photo } from "@/components/person";
import { Button, cx, Round, Sheet } from "@/components/ui";
import { useProblem } from "@/features/actions";
import { api, errorText } from "@/services/api";
import { fa, when } from "@/services/fa";
import type { MyStory, Person, Story } from "@/services/types";

/** Whose stories are open. Without a person they are one's own. */
export type Reel = { person?: Person; stories: (Story | MyStory)[] };
const SECONDS = 6;

/** Full screen, one after another and then on to the next person. The left moves on, the right goes back, holding stops it. */
export function StoryViewer({ reels, start, onClose, onAdd, onOpen, onMessage, onSafety }: { reels: Reel[]; start: number; onClose: () => void; onAdd: () => void; onOpen: (p: Person) => void; onMessage: (p: Person) => void; onSafety: (p: Person) => void }) {
  const client = useQueryClient();
  const problem = useProblem();
  const box = useRef<HTMLDialogElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const run = useRef<Animation | null>(null);
  const pressed = useRef(0);
  // Begins at the first one not seen yet.
  const first = (r: Reel) => Math.max(0, r.stories.findIndex((s) => "seen" in s && !s.seen));
  const [[g, i], go] = useState<[number, number]>(() => [start, first(reels[start]!)]);
  const [ready, setReady] = useState("");
  const reel = reels[g]!, story = reel.stories[i]!, person = reel.person;
  const close = useCallback(() => { client.invalidateQueries({ queryKey: ["stories"] }); onClose(); }, [client, onClose]);
  const move = (by: 1 | -1) => {
    if (reel.stories[i + by]) return go([g, i + by]);
    const next = reels[g + by];
    if (next) go([g + by, by > 0 ? first(next) : next.stories.length - 1]);
    else if (by > 0) close();
    else run.current?.play();
  };
  const latest = useRef(move);
  useEffect(() => { latest.current = move; });
  useEffect(() => { const d = box.current!; if (!d.open) d.showModal(); }, []);
  // Counted from when the picture is there, not from when it was asked for.
  useEffect(() => {
    if (ready !== story.id) return;
    if (person) api("POST", `/stories/${story.id}/seen`).catch(() => {});
    const a = bar.current!.animate([{ width: "0%" }, { width: "100%" }], { duration: SECONDS * 1000, fill: "forwards" });
    a.onfinish = () => latest.current(1);
    run.current = a;
    return () => { a.onfinish = null; a.cancel(); };
  }, [ready, story.id, person]);
  const up = (e: PointerEvent<HTMLDivElement>) => {
    if (!pressed.current) return;
    const held = Date.now() - pressed.current > 300, r = e.currentTarget.getBoundingClientRect();
    pressed.current = 0;
    if (held) run.current?.play(); else move((e.clientX - r.left) / r.width < 0.66 ? 1 : -1);
  };
  const remove = async () => {
    run.current?.pause();
    if (!await ask("استوری حذف شود؟", "این کار برگشت ندارد.", "حذف", true)) return run.current?.play();
    try { await api("DELETE", `/stories/${story.id}`); close(); } catch (e) { problem(e); }
  };
  const mine = "views" in story ? story : null;
  return (
    <dialog ref={box} aria-label={person ? `استوری ${person.name}` : "استوری تو"} onClose={close} onKeyDown={(e) => { if (e.key === "ArrowLeft") move(1); if (e.key === "ArrowRight") move(-1); }} className="m-auto h-dvh max-h-none w-full max-w-none bg-black text-cream backdrop:bg-black sm:h-[min(56rem,96dvh)] sm:max-w-md sm:overflow-hidden sm:rounded-3xl">
      <div className="relative h-full select-none">
        <div className="absolute inset-0 touch-none" onPointerDown={() => { pressed.current = Date.now(); run.current?.pause(); }} onPointerUp={up} onPointerCancel={() => { pressed.current = 0; run.current?.play(); }} onContextMenu={(e) => e.preventDefault()}>
          <StoryPhoto key={story.id} url={story.url} onReady={() => setReady(story.id)} onFail={() => setReady(story.id)} />
        </div>
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/75 to-transparent px-4 pt-3 pb-12">
          <div aria-hidden className="flex gap-1.5">{reel.stories.map((s, k) => <span key={s.id} className="h-1 grow overflow-hidden rounded-full bg-white/35"><span ref={k === i ? bar : undefined} className="block h-full rounded-full bg-[#c4281f]" style={{ width: k < i ? "100%" : 0 }} /></span>)}</div>
          <div className="mt-3 flex items-center gap-3">{person && <Avatar person={person} size={42} />}<div className="min-w-0 grow leading-snug"><p className="truncate font-bold">{person?.name ?? "استوری تو"}</p><p className="text-xs text-cream/80">{mine?.status === "pending" ? "در حال بررسی" : when(story.at)}</p></div>
            <span className="pointer-events-auto flex gap-2">{person && <Round label="گزارش یا مسدود کردن" icon={EllipsisVertical} size={44} onClick={() => { close(); onSafety(person); }} />}<Round label="بستن" icon={X} size={44} onClick={close} /></span></div>
        </div>
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-4 pt-12 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          {person ? <div className="flex gap-3"><Button icon={MessageSquareText} className="grow" onClick={() => { close(); onMessage(person); }}>پیام به {person.name}</Button><Round label={`پروفایل ${person.name}`} icon={UserRound} onClick={() => { close(); onOpen(person); }} /></div>
            : <div className="flex items-center gap-3">{mine?.status === "pending" ? <p className="grow text-sm">بعد از تأیید همکاران ما، ۲۴ ساعت دیده می‌شود.</p> : <p className="flex grow items-center gap-2 text-sm"><Eye className="size-5" aria-hidden />{mine?.views ? `${fa(mine.views)} نفر دیده‌اند` : "هنوز کسی ندیده"}</p>}
              <Round label="حذف این استوری" icon={Trash2} onClick={remove} /><Round label="استوری تازه" icon={Plus} onClick={() => { close(); onAdd(); }} /></div>}
        </div>
      </div>
    </dialog>
  );
}

function StoryPhoto({ url, onReady, onFail }: { url: string; onReady: () => void; onFail: () => void }) {
  return <Photo url={url} alt="" className="bg-black! object-contain! pointer-events-none" onLoad={onReady} onError={onFail} />;
}

/** A look at the picture before it goes. */
export function NewStory({ file, onClose }: { file: File | null; onClose: () => void }) {
  return <Sheet open={!!file} onClose={onClose} title="استوری تازه">{file && <NewStoryForm file={file} onClose={onClose} />}</Sheet>;
}
function NewStoryForm({ file, onClose }: { file: File; onClose: () => void }) {
  const client = useQueryClient();
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { const u = URL.createObjectURL(file); setPreview(u); return () => URL.revokeObjectURL(u); }, [file]);
  const send = async () => {
    const body = new FormData();
    body.append("photo", file);
    setBusy(true); setError("");
    try { await api("POST", "/stories", body); await client.invalidateQueries({ queryKey: ["stories"] }); onClose(); } catch (e) { setError(errorText(e)); setBusy(false); }
  };
  return <>
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {preview && <img src={preview} alt="پیش‌نمایش استوری" className={cx("mx-auto max-h-[50dvh] rounded-2xl object-contain", busy && "opacity-60")} />}
    <p className="text-sm text-dim">همکاران ما اول عکس را می‌بینند. بعد از تأیید، تا ۲۴ ساعت به کسانی نشان داده می‌شود که با آن‌ها گفتگو داری یا به هم پیشنهاد می‌شوید.</p>
    {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    <Button busy={busy} icon={Plus} onClick={send}>گذاشتن استوری</Button>
  </>;
}
