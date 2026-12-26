"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ask, tell } from "@/components/dialog";
import { Button, cx, Field, Mark, State } from "@/components/ui";
import { useMe } from "@/hooks/data";
import { api, ApiError, errorText, media } from "@/services/api";
import { digits, fa, money, when } from "@/services/fa";

type Stats = { members: number; new_week: number; active_day: number; matches: number; subscribers: number; revenue_month: number; currency: string; queue: { photos: number; stories: number; verifications: number; reports: number } };
type Report = { id: string; category: string; details: string; created_at: string; open_against: number; reported: { id: string; status: string; warnings: number } | null; evidence: { profile: { name: string; bio: string } | null; messages: { from: string; body: string; image: boolean; at: string }[] } };
type Member = { id: string; name: string | null; status: string; role: string; warnings: number; created_at: string; last_active_at: string; subscription: string; verified: boolean; reports: number };
const STATUS: Record<string, string> = { active: "فعال", limited: "محدود", banned: "بسته‌شده" };

export default function Admin() {
  const stats = useQuery({ queryKey: ["admin", "stats"], queryFn: () => api<Stats>("GET", "/admin/stats"), refetchInterval: 60_000 });
  const [tab, setTab] = useState("photos");
  if (stats.isPending) return <State busy />;
  if (stats.error instanceof ApiError && stats.error.code === "totp") return <Totp onDone={() => stats.refetch()} />;
  if (stats.error instanceof ApiError && [401, 404].includes(stats.error.status)) return <NotStaff />;
  if (stats.isError) return <State title="بارگذاری نشد" note={errorText(stats.error)}><Button onClick={() => stats.refetch()}>تلاش دوباره</Button></State>;
  const s = stats.data;
  const tabs: [string, string, number?][] = [["photos", "عکس‌ها", s.queue.photos], ["stories", "استوری‌ها", s.queue.stories], ["verifications", "سلفی‌ها", s.queue.verifications], ["reports", "گزارش‌ها", s.queue.reports], ["members", "اعضا"], ["actions", "سوابق"]];
  return (
    <main className="mx-auto max-w-6xl px-5 py-7">
      <header className="mb-7 flex items-center gap-3"><Mark size={34} /><h1 className="grow text-4xl">پنل مدیریت</h1><Link href="/discover" className="text-dim hover:text-cream">برگشت به اپ</Link></header>
      <dl className="mb-7 flex flex-wrap gap-x-10 gap-y-4 border-y border-line py-5">{([["اعضا", fa(s.members)], ["تازه در این هفته", fa(s.new_week)], ["فعال در ۲۴ ساعت", fa(s.active_day)], ["آشنایی‌ها", fa(s.matches)], ["مشترک‌ها", fa(s.subscribers)], ["درآمد ۳۰ روز", money(s.revenue_month, s.currency)]] as const).map(([k, v]) => <div key={k}><dt className="text-sm text-dim">{k}</dt><dd className="text-2xl font-bold">{v}</dd></div>)}</dl>
      <div role="tablist" className="no-bar mb-6 flex gap-1 overflow-x-auto">{tabs.map(([id, label, n]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={cx("min-h-11 shrink-0 rounded-xl px-5", tab === id ? "red-fill font-bold" : "text-dim hover:text-cream")}>{label}{!!n && ` (${fa(n)})`}</button>)}</div>
      {tab === "photos" ? <Photos key="p" name="photos" /> : tab === "stories" ? <Photos key="s" name="stories" /> : tab === "verifications" ? <Verifications /> : tab === "reports" ? <Reports /> : tab === "members" ? <Members /> : <Actions />}
    </main>
  );
}

/** Says which account this is: nearly always the panel was opened with another number than the one given access. */
function NotStaff() {
  const client = useQueryClient();
  const me = useMe();
  const leave = async () => { await api("POST", "/auth/logout").catch(() => {}); client.clear(); location.assign("/login"); };
  if (me.isPending) return <State busy />;
  const id = me.data?.phone ?? me.data?.email;
  return <State title={id ? "این حساب ادمین نیست" : "اول وارد شو"} note={id ? <>الان با <bdi dir="ltr">{id}</bdi> وارد شده‌ای. با شماره یا ایمیلی وارد شو که دسترسی ادمین گرفته است.</> : "با شماره یا ایمیل ادمین وارد شو و دوباره همین صفحه را باز کن."}><Button onClick={leave}>{id ? "خروج و ورود با حساب دیگر" : "ورود"}</Button></State>;
}

function Totp({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const send = async () => { try { await api("POST", "/admin/confirm", { code }); onDone(); } catch (e) { setError(errorText(e)); setCode(""); } };
  return <main className="mx-auto grid min-h-dvh max-w-sm content-center px-6"><form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); send(); }}><Mark size={46} /><h1 className="text-4xl">ورود دومرحله‌ای</h1><Field label="کد برنامه‌ی تأیید (Authenticator)" dir="ltr" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => setCode(digits(e.target.value).replace(/\D/g, "").slice(0, 6))} error={error} /><Button type="submit" disabled={code.length < 6}>ادامه</Button></form></main>;
}

function useQueue<T>(name: string) {
  const client = useQueryClient();
  const q = useQuery({ queryKey: ["admin", name], queryFn: () => api<T[]>("GET", `/admin/${name}`) });
  const decide = async (id: string, body: object) => { try { await api("POST", `/admin/${name}/${id}`, body); } catch (e) { await tell("نشد", errorText(e)); } client.invalidateQueries({ queryKey: ["admin"] }); };
  const view = (render: (rows: T[]) => ReactNode) => (q.isPending ? <State busy /> : q.isError ? <State title="بارگذاری نشد" note={errorText(q.error)} /> : q.data.length ? render(q.data) : <State title="چیزی در صف نیست" />);
  return { decide, view };
}
/* eslint-disable @next/next/no-img-element */
function Photos({ name }: { name: "photos" | "stories" }) {
  const { decide, view } = useQueue<{ id: string; name: string; url: string }>(name);
  return view((rows) => <ul className="grid grid-cols-2 gap-5 md:grid-cols-4">{rows.map((p) => <li key={p.id} className="grid gap-2"><img src={media(p.url)} alt={`عکس ${p.name}`} className="aspect-[3/4] w-full rounded-xl bg-coal object-contain" /><p>{p.name}</p><div className="grid grid-cols-2 gap-2"><Button className="px-2" onClick={() => decide(p.id, { approve: true })}>تأیید</Button><Button className="px-2" tone="danger" onClick={() => decide(p.id, { approve: false })}>رد</Button></div></li>)}</ul>);
}
function Verifications() {
  const { decide, view } = useQueue<{ id: string; name: string; pose: string; selfie: string | null; photos: string[] }>("verifications");
  return view((rows) => <ul className="grid gap-8">{rows.map((v) => <li key={v.id} className="grid gap-3 border-b border-line pb-8"><h2 className="text-2xl">{v.name}</h2><p>حالت خواسته‌شده: <strong className="text-accent">{v.pose}</strong></p><div className="flex gap-3 overflow-x-auto">{v.selfie && <img src={v.selfie} alt="سلفی" className="h-72 rounded-xl outline-2 outline-accent" />}{v.photos.map((u) => <img key={u} src={media(u)} alt="عکس پروفایل" className="h-72 rounded-xl" />)}</div><div className="flex gap-3"><Button onClick={() => decide(v.id, { approve: true })}>همان شخص است</Button><Button tone="danger" onClick={() => decide(v.id, { approve: false })}>رد</Button></div></li>)}</ul>);
}
function Reports() {
  const { decide, view } = useQueue<Report>("reports");
  return view((rows) => <ul className="grid gap-8">{rows.map((r) => <li key={r.id} className="grid gap-3 border-b border-line pb-8">
    <h2 className="text-2xl">{r.category}</h2><p className="text-sm text-dim">{when(r.created_at)} · {r.reported ? `${r.evidence.profile?.name ?? ""}، ${STATUS[r.reported.status]}، ${fa(r.reported.warnings)} تذکر، ${fa(r.open_against)} گزارش باز` : "حسابش را حذف کرده است"}</p>
    {r.details && <p className="rounded-xl quote p-4">{r.details}</p>}{r.evidence.profile?.bio && <p className="text-sm text-dim">معرفی: {r.evidence.profile.bio}</p>}
    {r.evidence.messages.length > 0 && <ol className="grid max-h-80 gap-1.5 overflow-y-auto rounded-xl border border-line p-4 text-sm">{r.evidence.messages.map((m, i) => <li key={i}><strong className={m.from === "reported" ? "text-alert" : "text-dim"}>{m.from === "reported" ? "گزارش‌شده" : "گزارش‌دهنده"}:</strong> {m.image ? "(عکس)" : m.body}</li>)}</ol>}
    <div className="flex flex-wrap gap-3"><Button tone="line" onClick={() => decide(r.id, { decision: "dismissed" })}>تخلف نبود</Button><Button tone="line" onClick={() => decide(r.id, { decision: "warned" })}>تذکر</Button><Button tone="danger" onClick={async () => { if (await ask("حساب بسته شود؟", "شماره و ایمیلش هم دیگر نمی‌تواند ثبت‌نام کند.", "بستن حساب", true)) decide(r.id, { decision: "banned" }); }}>بستن حساب</Button></div></li>)}</ul>);
}
function Members() {
  const [query, setQuery] = useState("");
  const [m, setM] = useState<Member | null>(null);
  const [error, setError] = useState("");
  const find = async (q: string) => { setError(""); try { setM(await api<Member>("GET", `/admin/members?${new URLSearchParams({ q })}`)); } catch (e) { setM(null); setError(errorText(e)); } };
  const put = async (status: string) => { if (status === "banned" && !await ask("حساب بسته شود؟", "از همه‌ی دستگاه‌ها خارج می‌شود.", "بستن حساب", true)) return; try { await api("POST", `/admin/members/${m!.id}/status`, { status }); find(m!.id); } catch (e) { tell("نشد", errorText(e)); } };
  return (
    <div className="grid max-w-xl gap-6"><form className="flex items-start gap-3" onSubmit={(e) => { e.preventDefault(); find(query); }}><Field label="شماره، ایمیل یا شناسه‌ی کامل" dir="ltr" className="grow" value={query} onChange={(e) => setQuery(e.target.value)} error={error} /><Button type="submit" className="mt-8" disabled={!query.trim()}>پیدا کن</Button></form>
      {m && <div className="grid gap-4 rounded-2xl border border-line p-6"><h2 className="text-3xl">{m.name ?? "بدون پروفایل"}</h2><p className="text-dim">{STATUS[m.status]} · {m.subscription} · {m.verified ? "تأییدشده" : "تأییدنشده"} · {fa(m.warnings)} تذکر · {fa(m.reports)} گزارش · عضو از {when(m.created_at)}</p><div className="flex flex-wrap gap-3">{["active", "limited", "banned"].filter((x) => x !== m.status).map((x) => <Button key={x} tone={x === "banned" ? "danger" : "line"} onClick={() => put(x)}>{{ active: "فعال کردن", limited: "محدود کردن", banned: "بستن حساب" }[x]}</Button>)}</div></div>}</div>
  );
}
function Actions() {
  const { view } = useQueue<{ id: number; action: string; subject: string; admin_id: string; created_at: string }>("actions");
  return view((rows) => <div className="overflow-x-auto"><table className="w-full text-start text-sm"><thead className="text-dim"><tr>{["زمان", "کار", "درباره‌ی", "مدیر"].map((h) => <th key={h} className="p-2 text-start font-normal">{h}</th>)}</tr></thead><tbody>{rows.map((a) => <tr key={a.id} className="border-t border-line"><td className="p-2">{when(a.created_at)}</td><td className="p-2" dir="ltr">{a.action}</td><td className="p-2" dir="ltr">{a.subject.slice(0, 8)}</td><td className="p-2" dir="ltr">{a.admin_id?.slice(0, 8)}</td></tr>)}</tbody></table></div>);
}
