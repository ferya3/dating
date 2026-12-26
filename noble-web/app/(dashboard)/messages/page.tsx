"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar, Name } from "@/components/person";
import { Button, cx, State } from "@/components/ui";
import { useConversations } from "@/hooks/data";
import { errorText } from "@/services/api";
import { fa, when } from "@/services/fa";

export default function Messages() {
  const router = useRouter();
  const q = useConversations();
  const fresh = q.data?.filter((c) => !c.last) ?? [], talks = q.data?.filter((c) => c.last) ?? [];
  return (
    <><h1 className="mb-5 text-4xl">پیام</h1>
      {q.isPending ? <State busy /> : q.isError ? <State title="بارگذاری نشد" note={errorText(q.error)}><Button onClick={() => q.refetch()}>تلاش دوباره</Button></State>
        : !q.data.length ? <State title="هنوز گفتگویی نداری" note="وقتی دو نفر هم را بپسندند، گفتگو این‌جا باز می‌شود."><Button tone="line" onClick={() => router.push("/discover")}>دیدن آدم‌ها</Button></State> : <>
          {fresh.length > 0 && <section className="mb-6"><h2 className="mb-3 text-2xl">تازه آشنا شدید</h2><ul className="no-bar -mx-4 flex gap-5 overflow-x-auto px-4">{fresh.map((c) => <li key={c.id}><Link href={`/messages/${c.id}`} className="grid justify-items-center gap-1.5"><Avatar person={c.person} size={80} /><span className="max-w-20 truncate text-sm">{c.person.name}</span></Link></li>)}</ul></section>}
          <ul className="divide-y divide-line">{talks.map((c) => <li key={c.id}><Link href={`/messages/${c.id}`} className="flex items-center gap-4 py-4"><Avatar person={c.person} size={62} /><span className="min-w-0 grow"><span className="flex items-baseline justify-between gap-3"><Name person={c.person} className="text-2xl" /><time className="shrink-0 text-xs text-dim">{when(c.last!.at)}</time></span>
            <span className="flex items-center gap-3"><span className={cx("grow truncate text-sm", c.unread ? "font-bold text-cream" : "text-dim")}>{c.last!.mine && "تو: "}{c.last!.body}</span>{c.unread > 0 && <span className="gild grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-bold" aria-label={`${fa(c.unread)} پیام نخوانده`}>{fa(c.unread)}</span>}</span></span></Link></li>)}</ul></>}</>
  );
}
