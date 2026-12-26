"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Minus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { tell } from "@/components/dialog";
import { Button, cx, State } from "@/components/ui";
import { useMe } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { fa, fullDate, money } from "@/services/fa";
import type { Plans, Tier } from "@/services/types";

const ROWS: [string, (t: Tier) => string | boolean][] = [
  ["دیدن پروفایل‌ها", () => true], ["پسند در روز", (t) => (t.likes_per_day === null ? "نامحدود" : fa(t.likes_per_day))], ["دیدن کسانی که تو را پسندیده‌اند", (t) => (t.see_likers ? "همه" : "روزی یک نفر")],
  ["فیلتر پیشرفته", (t) => (t.filters === null ? "همه" : fa(t.filters))], ["جزئیات سازگاری", (t) => t.breakdown], ["پیشنهاد بخش سازگاری", (t) => `${fa(t.picks)} نفر`], ["بازگشت به نفر قبلی", (t) => t.rewind], ["نمایش اولویت‌دار", (t) => (t.priority ? (t.priority > 1 ? "بیشترین" : true) : false)],
];
const NAMES = { free: "Free", premium: "Premium", elite: "Elite" } as const;

function Premium() {
  const me = useMe().data!;
  const client = useQueryClient();
  const params = useSearchParams();
  const paymentId = params.get("payment");
  const plans = useQuery({ queryKey: ["plans"], queryFn: () => api<Plans>("GET", "/plans") });
  const payment = useQuery({ queryKey: ["payment", paymentId], queryFn: () => api<{ status: string }>("GET", `/payments/${paymentId}`), enabled: !!paymentId, refetchInterval: (q) => (q.state.data?.status === "paid" || q.state.dataUpdateCount > 20 ? false : 2000) });
  const paid = payment.data?.status === "paid";
  useEffect(() => { if (paid) ["me", "discover", "picks", "likes"].forEach((k) => client.invalidateQueries({ queryKey: [k] })); }, [paid, client]);
  const [tier, setTier] = useState<"premium" | "elite">("premium");
  const [busy, setBusy] = useState("");
  const buy = async (plan: string) => { setBusy(plan); try { window.location.assign((await api<{ url: string }>("POST", "/checkout", { plan })).url); } catch (e) { setBusy(""); tell("نشد", errorText(e)); } };
  if (plans.isPending) return <State busy />;
  if (plans.isError) return <State title="بارگذاری نشد" note={errorText(plans.error)}><Button onClick={() => plans.refetch()}>تلاش دوباره</Button></State>;
  const { tiers, currency } = plans.data;
  return (
    <div className="mx-auto grid max-w-3xl gap-8">
      <header><h1 className="text-5xl">اشتراک ویژه</h1>{me.subscription.until && <p className="text-gold">اشتراک {NAMES[me.subscription.tier]} تو تا {fullDate(me.subscription.until)} فعال است.</p>}</header>
      {paymentId && <p role="status" className="rounded-xl border border-gold/50 p-4">{paid ? "پرداخت انجام شد و اشتراکت باز شد. ممنون." : "منتظر تأیید بانک هستیم. این صفحه خودش تازه می‌شود."}</p>}
      {params.get("failed") && <p role="alert" className="rounded-xl border border-alert/50 p-4">پرداخت انجام نشد. اگر پولی کم شده، بانک آن را برمی‌گرداند.</p>}
      <table className="w-full border-collapse text-sm sm:text-base"><thead><tr><th className="sr-only">امکانات</th>{(["free", "premium", "elite"] as const).map((t) => <th key={t} dir="ltr" className={cx("w-[21%] pb-3 font-mark text-xl font-medium sm:text-2xl", t !== "free" && "text-gold")}>{NAMES[t]}</th>)}</tr></thead>
        <tbody>{ROWS.map(([label, get]) => <tr key={label} className="border-t border-line"><th scope="row" className="py-3 text-start font-normal">{label}</th>{(["free", "premium", "elite"] as const).map((t) => { const v = get(tiers[t]!); return <td key={t} className="px-1 text-center">{v === true ? <Check className="mx-auto size-5 text-gold" aria-label="دارد" /> : v === false ? <Minus className="mx-auto size-5 text-dim" aria-label="ندارد" /> : v}</td>; })}</tr>)}</tbody></table>
      <section className="grid gap-4"><div className="grid grid-cols-2 rounded-xl border border-line p-1" role="group" aria-label="نوع اشتراک">{(["premium", "elite"] as const).map((t) => <button key={t} type="button" aria-pressed={tier === t} onClick={() => setTier(t)} className={cx("min-h-11 rounded-lg font-bold", tier === t ? "gild" : "text-dim")}>{NAMES[t]}</button>)}</div>
        <div className="grid gap-4 sm:grid-cols-2">{plans.data.plans.filter((p) => p.tier === tier).map((p) => <div key={p.id} className="grid gap-4 rounded-2xl bg-cream p-6 text-ink"><div><p>{fa(p.months)} ماه</p><p className="font-display text-4xl font-semibold">{money(p.amount, currency)}</p>{p.months > 1 && <p className="text-sm text-[#6b5836]">ماهی {money(Math.round(p.amount / p.months / 10) * 10, currency)}</p>}</div><Button tone="ink" busy={busy === p.id} disabled={!!busy} onClick={() => buy(p.id)}>خرید</Button></div>)}</div>
        <p className="text-sm text-dim">خودکار تمدید نمی‌شود؛ بعد از پایان مدت، حساب به حالت رایگان برمی‌گردد. اشتراک، درصد سازگاری را عوض نمی‌کند.</p></section>
    </div>
  );
}
export default function Page() { return <Suspense><Premium /></Suspense>; }
