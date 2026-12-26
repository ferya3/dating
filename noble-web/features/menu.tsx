"use client";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Crown, Heart, RefreshCw, Settings, SlidersHorizontal, Sparkles, Undo2, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Avatar } from "@/components/person";
import { Button, Sheet, Wordmark } from "@/components/ui";
import { useProblem } from "@/features/actions";
import { useLikes, useMe, useNews, usePlace, type Deck } from "@/hooks/data";
import { api } from "@/services/api";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";

type Props = { open: boolean; onClose: () => void };

/** Everything that has no place of its own in the bar of a phone. */
export function Drawer({ open, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const place = usePlace();
  const me = useMe().data!;
  const likes = useLikes().data?.total ?? 0;
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  const rows: [string, string, LucideIcon, number?][] = [["/profile", "پروفایل من", UserRound], ["/likes", "علاقه‌ها", Heart, likes], ["/compatibility", "سازگاری", Sparkles], ["/news", "اعلان‌ها", Bell], ["/premium", "NOBLE Premium", Crown], ["/settings", "تنظیمات و حریم خصوصی", Settings]];
  return (
    <dialog ref={ref} aria-label="منو" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className="m-0 h-dvh max-h-none w-75 rounded-e-[1.9rem] bg-[#141415] text-cream backdrop:bg-black/70">
      {open && <div className="flex min-h-full flex-col p-3.5 pt-7"><div className="mb-5 flex items-center gap-3.5 px-3"><Avatar person={{ name: "", photos: me.photos[0] ? [me.photos[0].url] : [] }} size={62} /><div className="min-w-0"><p className="truncate text-lg font-bold">{me.profile!.name}، {fa(me.age!)}</p><p className="truncate text-sm text-dim">{place(me.profile!.city_id)}</p></div></div>
        {rows.map(([href, label, Icon, n]) => <Link key={href} href={href} onClick={onClose} className="flex items-center gap-4 rounded-2xl px-3 py-3.5 hover:bg-coal"><Icon className="size-[1.35rem]" strokeWidth={1.8} aria-hidden /><span className="grow">{label}</span>{!!n && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-red px-1.5 text-xs font-bold leading-none">{fa(n)}</span>}</Link>)}
        <p className="mt-auto pt-6 text-center"><Wordmark className="text-lg" /></p></div>}
    </dialog>
  );
}

export function More({ open, onClose }: Props) {
  const router = useRouter();
  const client = useQueryClient();
  const problem = useProblem();
  const news = useNews().data?.some((n) => !n.read_at);
  const to = (href: string) => { onClose(); router.push(href); };
  const undo = async () => {
    onClose();
    try {
      const r = await api<{ person: Person | null }>("POST", "/likes/rewind");
      if (r.person) client.setQueriesData<Deck>({ queryKey: ["discover"] }, (d) => d && { ...d, people: [r.person!, ...d.people.filter((p) => p.id !== r.person!.id)] });
      router.push("/discover");
    } catch (e) { problem(e); }
  };
  const refresh = () => { ["discover", "stories"].forEach((k) => client.invalidateQueries({ queryKey: [k] })); to("/discover"); };
  return (
    <Sheet open={open} onClose={onClose} title="بیشتر"><div className="grid gap-2.5">
      <Button tone="line" icon={Bell} onClick={() => to("/news")}>{news ? "اعلان‌ها (تازه دارد)" : "اعلان‌ها"}</Button>
      <Button tone="line" icon={SlidersHorizontal} onClick={() => to("/settings#filters")}>چه کسی را نشانم بده</Button>
      <Button tone="line" icon={Undo2} onClick={undo}>برگرداندن آخرین نفری که رد کردم</Button>
      <Button tone="line" icon={RefreshCw} onClick={refresh}>تازه کردن پیشنهادها</Button></div></Sheet>
  );
}
