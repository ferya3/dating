"use client";
import { Heart, House, MessageSquareText, Search, Sparkles, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button, cx, Mark, State, Wordmark } from "@/components/ui";
import { useConversations, useLikes, useMe } from "@/hooks/data";
import { useRealtime } from "@/hooks/realtime";
import { ApiError, errorText } from "@/services/api";
import { fa } from "@/services/fa";

// The first three are the bar of a phone, where the rest is in the menu of the first page; a wide screen shows all.
const NAV: [string, string, LucideIcon][] = [["/discover", "خانه", House], ["/search", "جست‌وجو", Search], ["/messages", "پیام‌ها", MessageSquareText], ["/likes", "علاقه‌ها", Heart], ["/compatibility", "سازگاری", Sparkles], ["/profile", "پروفایل", UserRound]];

export default function Dashboard({ children }: { children: ReactNode }) {
  const router = useRouter();
  const me = useMe();
  const out = me.error instanceof ApiError && [401, 403].includes(me.error.status);
  const fresh = me.data && !me.data.profile;
  useEffect(() => { if (out) router.replace("/login"); else if (fresh) router.replace("/setup"); }, [out, fresh, router]);
  if (me.isError && !out) return <State title="وصل نشد" note={errorText(me.error)}><Button onClick={() => me.refetch()}>تلاش دوباره</Button></State>;
  if (!me.data?.profile) return <State busy />;
  return <Shell>{children}</Shell>;
}

function Shell({ children }: { children: ReactNode }) {
  useRealtime();
  const path = usePathname();
  const unread = useConversations().data?.reduce((n, c) => n + c.unread, 0) ?? 0;
  const likes = useLikes().data?.total ?? 0;
  const at = NAV.findIndex(([href]) => path.startsWith(href));
  const inChat = /^\/messages\/./.test(path);
  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <nav aria-label="بخش‌های اصلی" className={cx("fixed inset-x-6 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-[26rem] overflow-hidden rounded-full border border-white/10 bg-[#202021]/65 backdrop-blur-xl lg:sticky lg:inset-x-auto lg:top-0 lg:mx-0 lg:h-dvh lg:rounded-none lg:border-y-0 lg:border-s-0 lg:border-line lg:bg-transparent lg:p-5", inChat && "max-lg:hidden")}>
        <Link href="/discover" className="mb-10 hidden items-center gap-3 px-3 pt-3 lg:flex" aria-label="NOBLE"><Mark size={30} /><Wordmark className="text-2xl" /></Link>
        {at >= 0 && at < 3 && <span aria-hidden className="absolute inset-y-0 w-3/5 bg-[radial-gradient(closest-side,rgb(161_28_22/0.75),transparent)] transition-[inset-inline-start] duration-300 lg:hidden" style={{ insetInlineStart: `${at * 33.33 - 13}%` }} />}
        <ul className="relative grid grid-cols-3 lg:grid-cols-1 lg:gap-1">{NAV.map(([href, label, Icon], i) => {
          const on = i === at, n = href === "/messages" ? unread : href === "/likes" ? likes : 0;
          return <li key={href} className={cx(i > 2 && "max-lg:hidden")}><Link href={href} aria-current={on ? "page" : undefined} className={cx("flex h-17 items-center justify-center transition lg:h-auto lg:justify-start lg:gap-3 lg:rounded-full lg:p-1.5", on ? "lg:bg-coal" : "lg:text-dim lg:hover:text-cream")}>
            <span className={cx("relative grid size-12 place-items-center rounded-full transition-colors duration-300 lg:size-10", on && "bg-red")}><Icon className="size-[1.4rem]" strokeWidth={2} aria-hidden />{n > 0 && <span className="absolute -end-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-amber px-1 text-xs font-bold leading-none text-black">{fa(n)}</span>}</span><span className="max-lg:sr-only">{label}</span></Link></li>;
        })}</ul>
      </nav>
      <main className={cx("mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-10", inChat ? "" : at === 0 ? "pt-5 lg:py-9" : "pt-5 pb-28 lg:py-9")}>{children}</main>
    </div>
  );
}
