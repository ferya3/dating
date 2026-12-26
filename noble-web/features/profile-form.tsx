"use client";
import { Star, Trash2, Upload } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ask } from "@/components/dialog";
import { Photo } from "@/components/person";
import { Area, Button, Choices, Field, Round, Select } from "@/components/ui";
import { useCatalog, useLabel, useMe } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import { digits, fa } from "@/services/fa";
import type { Me } from "@/services/types";

export type Draft = Pick<NonNullable<Me["profile"]>, "name" | "bio" | "height" | "education" | "job" | "smoking" | "marital" | "children" | "prompts" | "interests" | "intent" | "city_id"> & { seeking: string };
export const emptyDraft: Draft = { name: "", bio: "", height: null, education: null, job: "", smoking: null, marital: null, children: null, prompts: [], interests: [], intent: "", city_id: "", seeking: "" };
type Props = { draft: Draft; set: (d: Partial<Draft>) => void };

export function Goal({ draft, set }: Props) {
  const c = useCatalog();
  return <><Choices label="دنبال چه هستی؟" options={c?.intents ?? []} value={[draft.intent].filter(Boolean)} onChange={(v) => set({ intent: v[0] ?? "" })} note="فقط کسانی را نشانت می‌دهیم که هدفشان با تو جور باشد." /><Choices label="می‌خواهم آشنا شوم با" options={c?.seeking ?? []} value={[draft.seeking].filter(Boolean)} onChange={(v) => set({ seeking: v[0] ?? "" })} /></>;
}
/** Province first, then a city in it. Both are required, so the city is empty until it is chosen again. */
export function Place({ draft, set }: Props) {
  const c = useCatalog();
  const [chosen, setChosen] = useState<string>();
  const province = chosen ?? c?.cities.find((o) => o.id === draft.city_id)?.province ?? "";
  return (
    <div className="grid grid-cols-2 content-start gap-x-3 gap-y-1.5">
      <Select label="استان (لازم)" options={c?.provinces ?? []} value={province} onChange={(v) => { setChosen(v); set({ city_id: "" }); }} />
      <Select label="شهر (لازم)" options={c?.cities.filter((o) => o.province === province) ?? []} value={draft.city_id} onChange={(city_id) => set({ city_id })} />
      <p className="col-span-2 text-sm text-dim">{province ? "اگر شهرت در فهرست نیست، نزدیک‌ترین شهر را انتخاب کن." : "اول استان را انتخاب کن."}</p>
    </div>
  );
}
export function Interests({ draft, set }: Props) {
  return <Choices label={`علاقه‌ها (${fa(draft.interests.length)} از ۱۰)`} max={10} options={useCatalog()?.interests ?? []} value={draft.interests} onChange={(interests) => set({ interests })} />;
}
export function About({ draft, set }: Props) {
  const c = useCatalog();
  const facts = [["education", "تحصیلات"], ["smoking", "سیگار"], ["marital", "وضعیت تأهل"], ["children", "فرزند"]] as const;
  return (
    <>
      <Area label="معرفی کوتاه" value={draft.bio} maxLength={500} onChange={(e) => set({ bio: e.target.value })} hint="شماره، آی‌دی و محل دقیق کار یا خانه را ننویس." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="شغل" value={draft.job} maxLength={60} onChange={(e) => set({ job: e.target.value })} />
        <Field label="قد (سانتی‌متر)" inputMode="numeric" value={draft.height ? fa(draft.height) : ""} onChange={(e) => set({ height: Number(digits(e.target.value).replace(/\D/g, "").slice(0, 3)) || null })} />
        {facts.map(([k, l]) => <Select key={k} label={l} empty="نمی‌گویم" options={c?.[k] ?? []} value={draft[k]} onChange={(v) => set({ [k]: v || null })} />)}
      </div>
    </>
  );
}
export function Prompts({ draft, set }: Props) {
  const c = useCatalog();
  const rows = [...draft.prompts, ...(draft.prompts.length < 3 ? [{ id: "", answer: "" }] : [])];
  const put = (i: number, v: Partial<{ id: string; answer: string }>) => set({ prompts: rows.map((r, j) => (i === j ? { ...r, ...v } : r)).filter((r) => r.id) });
  return <>{rows.map((r, i) => <div key={i} className="grid gap-3"><Select label={`پرسش ${fa(i + 1)}`} empty="بدون پرسش" options={(c?.prompts ?? []).filter((o) => o.id === r.id || !draft.prompts.some((p) => p.id === o.id))} value={r.id} onChange={(id) => put(i, { id })} />{r.id && <Area label="جواب تو" rows={2} value={r.answer} maxLength={200} onChange={(e) => put(i, { answer: e.target.value })} />}</div>)}</>;
}

export function PhotoGrid() {
  const { data: me } = useMe();
  const client = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setError(""); try { await f(); await client.invalidateQueries({ queryKey: ["me"] }); } catch (e) { setError(errorText(e)); } finally { setBusy(false); } };
  const photos = me?.photos ?? [];
  return (
    <div className="grid gap-3">
      <ul className="grid grid-cols-3 gap-3">
        {photos.map((p, i) => <li key={p.id} className="relative aspect-[3/4] overflow-hidden rounded-xl border border-line"><Photo url={p.url} alt={`عکس ${fa(i + 1)} تو`} />
          {p.status !== "approved" && <span className={`absolute inset-x-0 top-0 bg-black/75 py-1 text-center text-xs ${p.status === "rejected" ? "text-alert" : ""}`}>{p.status === "rejected" ? "رد شد" : "در حال بررسی"}</span>}
          <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/85 p-1.5"><Round size={36} icon={Star} accent={i === 0} label={i === 0 ? "عکس اصلی" : "اصلی کردن این عکس"} disabled={busy} onClick={() => i && run(() => api("POST", `/photos/${p.id}/main`))} /><Round size={36} icon={Trash2} label="حذف این عکس" disabled={busy} onClick={async () => { if (await ask("عکس حذف شود؟", "این کار برگشت ندارد.", "حذف", true)) run(() => api("DELETE", `/photos/${p.id}`)); }} /></div></li>)}
        {photos.length < 6 && <li><button type="button" onClick={() => input.current?.click()} disabled={busy} className="grid aspect-[3/4] w-full place-content-center justify-items-center gap-2 rounded-xl border border-dashed border-accent/50 text-accent hover:bg-accent/5 disabled:opacity-50"><Upload className="size-6" aria-hidden />{busy ? "کمی صبر کن…" : "افزودن عکس"}</button></li>}
      </ul>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; const body = new FormData(); body.append("photo", f); run(() => api("POST", "/photos", body)); }} />
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
      <p className="text-sm text-dim">هر عکس بعد از تأیید همکاران ما به دیگران نشان داده می‌شود. مکان و مشخصات گوشی از داخل فایل پاک می‌شود.</p>
    </div>
  );
}

export function Quiz({ onSaved }: { onSaved: () => void }) {
  const questions = useCatalog()?.questions ?? [];
  const { data: me } = useMe();
  const [answers, setAnswers] = useState<Record<string, number>>(me?.answers ?? {});
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const q = questions[i];
  if (!q) return null;
  const pick = async (v: number) => {
    const next = { ...answers, [q.id]: v };
    setAnswers(next);
    if (i < questions.length - 1) return void setTimeout(() => setI(i + 1), 160);
    setBusy(true);
    try { await api("PUT", "/answers", { answers: next }); onSaved(); } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  };
  const words = ["اصلاً", "کم", "تا حدی", "زیاد", "کاملاً"];
  return (
    <div className="grid gap-6">
      <div className="h-1 rounded-full bg-stone" role="progressbar" aria-valuenow={i + 1} aria-valuemin={1} aria-valuemax={questions.length} aria-label="پیشرفت"><div className="red-fill h-full rounded-full transition-all" style={{ width: `${((i + 1) / questions.length) * 100}%` }} /></div>
      <p className="min-h-28 font-display text-3xl leading-snug" aria-live="polite">{q.body}</p>
      <div className="grid gap-2">{words.map((w, k) => <Button key={w} tone={answers[q.id] === k + 1 ? "accent" : "line"} disabled={busy} onClick={() => pick(k + 1)}>{w}</Button>)}</div>
      {error && <p role="alert" className="text-alert">{error}</p>}
      <div className="flex justify-between text-sm text-dim"><Button tone="plain" className="px-0" disabled={!i} onClick={() => setI(i - 1)}>پرسش قبل</Button><span className="self-center">{fa(i + 1)} از {fa(questions.length)}</span></div>
      <p className="text-sm text-dim">جواب‌هایت به کسی نشان داده نمی‌شود؛ فقط در درصد سازگاری اثر دارد.</p>
    </div>
  );
}
