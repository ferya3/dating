"use client";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, CircleDashed, Crown, Heart, ImageOff, MessageCircle, ScanFace, ShieldAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, cx, State } from "@/components/ui";
import { useNews } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { when } from "@/services/fa";

const NEWS: Record<string, [LucideIcon, string, string]> = {
  like: [Heart, "یک نفر تو را پسندید.", "/likes"], match: [MessageCircle, "هر دو پسندیدید. گفتگویتان باز شد.", "/messages"], photo_rejected: [ImageOff, "یکی از عکس‌هایت تأیید نشد. عکس دیگری بگذار.", "/profile/edit"],
  story_live: [CircleDashed, "استوری‌ات تأیید شد و تا ۲۴ ساعت دیده می‌شود.", "/discover"], story_rejected: [ImageOff, "استوری‌ات تأیید نشد. عکس دیگری بگذار.", "/discover"],
  verified: [BadgeCheck, "هویتت تأیید شد.", "/profile"], verification_failed: [ScanFace, "سلفی‌ات تأیید نشد. می‌توانی دوباره بگیری.", "/settings#verify"], warning: [ShieldAlert, "از همکاران ما تذکر گرفتی.", "/terms"], subscription: [Crown, "اشتراکت فعال شد.", "/premium"],
};

export default function News() {
  const client = useQueryClient();
  const q = useNews();
  // Seen by opening the page; what was new stays marked until the page is left.
  const loaded = q.isSuccess;
  useEffect(() => { if (loaded) api("POST", "/notifications/read").catch(() => {}); }, [loaded]);
  useEffect(() => () => { client.invalidateQueries({ queryKey: ["news"] }); }, [client]);
  const list = q.data?.filter((n) => NEWS[n.type]) ?? [];
  return (
    <div className="mx-auto max-w-xl"><h1 className="mb-4 text-4xl">اعلان‌ها</h1>
      {q.isPending ? <State busy /> : q.isError ? <State title="بارگذاری نشد" note={errorText(q.error)}><Button onClick={() => q.refetch()}>تلاش دوباره</Button></State> : !list.length ? <State title="خبر تازه‌ای نیست" note="پسندها، آشنایی‌ها و نتیجه‌ی بررسی عکس‌هایت این‌جا می‌آید." />
        : <ul className="divide-y divide-line">{list.map((n) => { const [Icon, text, href] = NEWS[n.type]!; return <li key={n.id}><Link href={href} className="flex items-center gap-4 py-4"><Icon className={cx("size-6 shrink-0", n.read_at ? "text-dim" : "text-accent")} strokeWidth={1.6} aria-hidden /><span className={cx("grow", !n.read_at && "font-bold")}>{text}</span><time className="text-xs text-dim">{when(n.created_at)}</time></Link></li>; })}</ul>}</div>
  );
}
