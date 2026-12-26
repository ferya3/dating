"use client";
import { Compass, Heart, MessageCircle, Sparkles, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Button, cx, Mark, State, Wordmark } from "@/components/ui";
import { useConversations, useLikes, useMe } from "@/hooks/data";
import { useRealtime } from "@/hooks/realtime";
import { ApiError, errorText } from "@/services/api";
import { fa } from "@/services/fa";

const NAV: [string, string, LucideIcon][] = [["/discover", "کشف", Compass], ["/likes", "علاقه‌ها", Heart], ["/messages", "پیام", MessageCircle], ["/compatibility", "سازگاری", Sparkles], ["/profile", "پروفایل", UserRound]];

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
  const inChat = /^\/messages\/./.test(path);
  return (
    <div className="lg:grid lg:grid-cols-[15rem_1fr]">
      <nav aria-label="بخش‌های اصلی" className={cx("fixed inset-x-0 bottom-0 z-20 border-t border-line bg-[#181a1c] pb-[env(safe-area-inset-bottom)] lg:sticky lg:top-0 lg:h-dvh lg:border-e lg:border-t-0 lg:bg-transparent lg:p-5", inChat && "max-lg:hidden")}>
        <Link href="/discover" className="mb-10 hidden items-center gap-3 px-3 pt-3 lg:flex" aria-label="NOBLE"><Mark size={30} /><Wordmark className="text-2xl" /></Link>
        <ul className="mx-auto grid max-w-lg grid-cols-5 lg:grid-cols-1 lg:gap-1">{NAV.map(([href, label, Icon]) => {
          const on = path.startsWith(href), n = href === "/messages" ? unread : href === "/likes" ? likes : 0;
          return <li key={href}><Link href={href} aria-current={on ? "page" : undefined} className={cx("relative grid justify-items-center gap-1 py-2.5 text-xs transition lg:flex lg:items-center lg:gap-3 lg:rounded-full lg:px-2 lg:py-2 lg:text-base", on ? "text-gold max-lg:bg-[radial-gradient(48%_80%_at_50%_0,rgb(233_198_120/0.32),transparent)] lg:bg-coal" : "text-dim hover:text-cream")}>
            {on && <span className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#f3d88f] to-transparent lg:hidden" />}
            <span className={cx("relative grid size-8 place-items-center rounded-full", on && "gild shadow-[0_0_18px_rgb(233_198_120/0.5)]")}><Icon className={on ? "size-[1.15rem]" : "size-6"} strokeWidth={on ? 2 : 1.6} aria-hidden />{n > 0 && <span className="gild absolute -end-2 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full px-1 text-xs font-bold leading-none">{fa(n)}</span>}</span>{label}</Link></li>;
        })}</ul>
      </nav>
      <main className={cx("mx-auto w-full max-w-5xl px-4 sm:px-6 lg:px-10", inChat ? "" : "pt-5 pb-28 lg:py-9")}>{children}</main>
    </div>
  );
}
