"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, LogOut, Minus, Plus, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ask, tell } from "@/components/dialog";
import { Button, Choices, Field, Panel, Round, Select, Toggle } from "@/components/ui";
import { useProblem } from "@/features/actions";
import { useCatalog, useMe } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { fa, when } from "@/services/fa";
import type { Me } from "@/services/types";

export default function Settings() {
  // The sections are not in the document when the browser looks for #filters.
  useEffect(() => { const el = document.getElementById(location.hash.slice(1)); if (el) setTimeout(() => el.scrollIntoView(), 60); }, []);
  return <div className="mx-auto grid max-w-xl gap-11 [&>*]:scroll-mt-6"><h1 className="-mb-4 text-4xl">تنظیمات</h1><Filters /><Privacy /><Hidden /><Verify /><Devices /><Account /></div>;
}

function Filters() {
  const client = useQueryClient();
  const problem = useProblem();
  const me = useMe().data!;
  const c = useCatalog();
  const [f, setF] = useState(() => { const { seeking: _s, ...rest } = me.preferences!; return { ...rest, dealbreakers: { ...rest.dealbreakers } }; });
  const [busy, setBusy] = useState(false);
  const limit = me.subscription.abilities.filters;
  const km = [{ id: "50", label: "تا ۵۰ کیلومتر" }, { id: "200", label: "تا ۲۰۰ کیلومتر" }, { id: "500", label: "تا ۵۰۰ کیلومتر" }, { id: "2000", label: "تا ۲۰۰۰ کیلومتر" }];
  const age = (key: "age_min" | "age_max", label: string) => { const put = (d: number) => { const v = f[key] + d; if (v < 18 || v > 99 || (key === "age_min" ? v > f.age_max : v < f.age_min)) return; setF({ ...f, [key]: v }); };
    return <div className="flex items-center gap-3"><span className="text-dim">{label}</span><Round size={40} icon={Minus} label={`کم کردن سن ${label}`} onClick={() => put(-1)} /><span className="w-8 text-center text-xl font-bold" aria-live="polite">{fa(f[key])}</span><Round size={40} icon={Plus} label={`زیاد کردن سن ${label}`} onClick={() => put(1)} /></div>; };
  const save = async () => { setBusy(true); try { await api("PUT", "/preferences", f); ["me", "discover", "picks"].forEach((k) => client.invalidateQueries({ queryKey: [k] })); await tell("ذخیره شد"); } catch (e) { problem(e); } finally { setBusy(false); } };
  return (
    <section id="filters" className="grid gap-6"><div><h2 className="text-3xl">چه کسی را نشانم بده</h2><p className="text-sm text-dim">این‌ها قطعی‌اند: کسی که بیرون از آن‌ها باشد، با هر درصدی، نشان داده نمی‌شود.</p></div>
      <div className="flex flex-wrap gap-x-10 gap-y-4">{age("age_min", "از")}{age("age_max", "تا")}</div>
      <Select label="استان" empty="همه‌ی استان‌ها" options={c?.provinces ?? []} value={f.province} onChange={(v) => setF({ ...f, province: v || null })} />
      <Select label="فاصله" empty="همه‌جا" options={km} value={f.max_distance_km ? String(f.max_distance_km) : null} onChange={(v) => setF({ ...f, max_distance_km: v ? Number(v) : null })} />
      <div className="grid gap-5 rounded-2xl border border-line p-5"><p className="text-sm text-dim">فیلترهای پیشرفته{limit !== null && ` (در حساب رایگان ${fa(limit)} مورد)`}</p>
        <Toggle title="فقط هویت‌های تأییدشده" checked={f.only_verified} onChange={(only_verified) => setF({ ...f, only_verified })} />
        {(["smoking", "marital", "children", "education"] as const).map((k) => <Choices key={k} max={6} label={{ smoking: "سیگار: قبول دارم", marital: "وضعیت تأهل: قبول دارم", children: "فرزند: قبول دارم", education: "تحصیلات: قبول دارم" }[k]} options={c?.[k] ?? []} value={f.dealbreakers[k] ?? []}
          onChange={(v) => { const { [k]: _old, ...rest } = f.dealbreakers; setF({ ...f, dealbreakers: v.length ? { ...rest, [k]: v } : rest }); }} />)}</div>
      <Button busy={busy} onClick={save}>ذخیره‌ی فیلترها</Button></section>
  );
}

function Privacy() {
  const client = useQueryClient();
  const problem = useProblem();
  const p = useMe().data!.profile!;
  const put = async (v: Partial<typeof p>) => { client.setQueryData<Me>(["me"], (m) => m && { ...m, profile: { ...m.profile!, ...v } }); try { await api("PUT", "/privacy", v); if ("hidden" in v) client.invalidateQueries({ queryKey: ["discover"] }); } catch (e) { client.invalidateQueries({ queryKey: ["me"] }); problem(e); } };
  return (
    <Panel title="حریم خصوصی">
      <Toggle title="عکس‌های خصوصی" note="عکس‌هایت تا آشنایی دوطرفه تار می‌مانند. نسخه‌ی اصلی اصلاً برای دیگران فرستاده نمی‌شود." checked={p.private_photos} onChange={(private_photos) => put({ private_photos })} />
      <Toggle title="حالت ناشناس" note="فقط کسانی تو را می‌بینند که خودت پسندیده باشی." checked={p.incognito} onChange={(incognito) => put({ incognito })} />
      <Toggle title="پنهان کردن پروفایل" note="از پیشنهادها بیرون می‌روی. گفتگوهایت می‌مانند." checked={p.hidden} onChange={(hidden) => put({ hidden })} />
      <Toggle title="نشان دادن «این روزها فعال»" note="ساعت دقیق آنلاین بودن هیچ‌وقت نشان داده نمی‌شود." checked={p.show_active} onChange={(show_active) => put({ show_active })} />
      <Toggle title="«دیده شد» در گفتگو" note="اگر خاموشش کنی، مال دیگران را هم نمی‌بینی." checked={p.read_receipts} onChange={(read_receipts) => put({ read_receipts })} />
    </Panel>
  );
}

function Hidden() {
  const contacts = useQuery({ queryKey: ["hidden"], queryFn: () => api<{ id: number; hint: string }[]>("GET", "/hidden-contacts") });
  const blocks = useQuery({ queryKey: ["blocks"], queryFn: () => api<{ id: string; name: string }[]>("GET", "/blocks") });
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const add = async () => { try { await api("POST", "/hidden-contacts", { identifier: value }); setValue(""); setError(""); contacts.refetch(); } catch (e) { setError(errorText(e)); } };
  return (
    <section className="grid gap-5"><div><h2 className="text-3xl">پنهان ماندن از آشناها</h2><p className="text-sm text-dim">شماره یا ایمیل کسی را بنویس تا همدیگر را نبینید. خود شماره را نگه نمی‌داریم و به کسی خبر نمی‌دهیم.</p></div>
      <form onSubmit={(e) => { e.preventDefault(); add(); }} className="flex items-start gap-3"><Field label="شماره یا ایمیل" dir="ltr" className="grow [&_input]:text-left" value={value} onChange={(e) => setValue(e.target.value)} error={error} /><Button type="submit" className="mt-8" disabled={!value.trim()}>پنهان کن</Button></form>
      {!!contacts.data?.length && <ul className="flex flex-wrap gap-2">{contacts.data.map((h) => <li key={h.id} className="flex items-center gap-1 rounded-full border border-line ps-4"><bdi dir="ltr">{h.hint}</bdi><Round size={36} icon={X} label={`برداشتن ${h.hint}`} className="border-transparent bg-transparent" onClick={() => api("DELETE", `/hidden-contacts/${h.id}`).then(() => contacts.refetch())} /></li>)}</ul>}
      {!!blocks.data?.length && <Panel title="مسدودشده‌ها">{blocks.data.map((b) => <div key={b.id} className="flex items-center justify-between py-2"><span>{b.name}</span><Button tone="plain" onClick={() => api("DELETE", `/blocks/${b.id}`).then(() => blocks.refetch())}>رفع مسدودی</Button></div>)}</Panel>}</section>
  );
}

function Verify() {
  const me = useMe();
  const status = me.data!.verification;
  const [pose, setPose] = useState<{ text: string; minutes: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const run = async (f: () => Promise<void>) => { setBusy(true); try { await f(); } catch (e) { tell("نشد", errorText(e)); setPose(null); } finally { setBusy(false); } };
  return (
    <section id="verify" className="grid gap-4"><h2 className="text-3xl">تأیید هویت با سلفی</h2>
      {status === "verified" ? <p className="text-accent">هویتت تأیید شده و نشانش کنار نامت است.</p> : status === "pending" ? <p>سلفی‌ات در حال بررسی است.</p> : pose ? <div className="grid gap-4 rounded-2xl quote p-6"><p className="font-display text-3xl font-semibold">{pose.text}</p><p>در همین حالت یک سلفی بگیر. {fa(pose.minutes)} دقیقه وقت داری.</p><Button  busy={busy} onClick={() => input.current?.click()}>گرفتن سلفی</Button></div>
        : <><p className="text-dim">یک حالت تصادفی نشانت می‌دهیم و در همان حالت سلفی می‌گیری. یک انسان آن را با عکس‌های پروفایلت مقایسه می‌کند. سلفی رمزشده می‌ماند، به کسی نشان داده نمی‌شود و بعد از بررسی پاک می‌شود.</p><Button tone="line" busy={busy} onClick={() => run(async () => setPose(await api("POST", "/verification/start")))}>شروع</Button></>}
      <input ref={input} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run(async () => { const b = new FormData(); b.append("selfie", f); await api("POST", "/verification/selfie", b); setPose(null); await me.refetch(); }); }} /></section>
  );
}

function Devices() {
  const q = useQuery({ queryKey: ["devices"], queryFn: () => api<{ id: number; device: string; last_used_at: string; current: boolean }[]>("GET", "/devices") });
  return <Panel title="دستگاه‌های واردشده">{q.data?.map((d) => <div key={d.id} className="flex min-h-16 items-center justify-between gap-3 py-2"><span>{d.device}<span className="block text-sm text-dim">{d.current ? "همین دستگاه" : `آخرین استفاده: ${when(d.last_used_at)}`}</span></span>{!d.current && <Button tone="plain" onClick={() => api("DELETE", `/devices/${d.id}`).then(() => q.refetch())}>خارج کن</Button>}</div>)}</Panel>;
}

function Account() {
  const router = useRouter();
  const client = useQueryClient();
  const me = useMe().data!;
  const leave = () => { client.clear(); router.replace("/"); };
  const erase = async () => { if (!await ask("حساب برای همیشه حذف شود؟", "پروفایل، عکس‌ها، پیام‌ها و گفتگوهایت پاک می‌شوند و اشتراکت از بین می‌رود. برگشتی ندارد.", "حذف همیشگی", true)) return; try { await api("DELETE", "/me", { confirm: "delete" }); leave(); } catch (e) { tell("نشد", errorText(e)); } };
  return (
    <section className="grid gap-4"><h2 className="text-3xl">حساب و داده‌های من</h2><p className="text-sm text-dim">ورود با <bdi dir="ltr">{me.phone ?? me.email}</bdi></p>
      <a href="/api/me/export" download className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-accent/45 hover:bg-accent/10"><Download className="size-5" aria-hidden />دریافت همه‌ی داده‌هایم</a>
      <Button tone="line" icon={LogOut} onClick={() => api("POST", "/auth/logout").finally(leave)}>خروج</Button><Button tone="danger" icon={Trash2} onClick={erase}>حذف حساب</Button></section>
  );
}
