"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ask } from "@/components/dialog";
import { Button, Choices, Field, Select, State } from "@/components/ui";
import { About, emptyDraft, Goal, Interests, PhotoGrid, Prompts, Quiz, type Draft } from "@/features/profile-form";
import { useCatalog, useMe } from "@/hooks/data";
import { api, ApiError, errorText } from "@/services/api";
import { birthDate, fa, MONTHS } from "@/services/fa";
import type { Me } from "@/services/types";

const STEPS = ["خودت را معرفی کن", "هدفت چیست؟", "چه چیزهایی دوست داری؟", "کمی از خودت بگو", "چند پرسش کوتاه", "عکس‌هایت"];

export default function Setup() {
  const router = useRouter();
  const client = useQueryClient();
  const me = useMe();
  const catalog = useCatalog();
  const [step, setStep] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [gender, setGender] = useState<string[]>([]);
  const [born, setBorn] = useState({ y: "", m: "", d: "" });
  const [consent, setConsent] = useState({ terms: false, sensitive: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { if (me.error instanceof ApiError && me.error.status === 401) router.replace("/login"); }, [me.error, router]);
  if (me.isPending || me.isError || !catalog) return <State busy />;
  const at = step ?? (me.data.profile ? 4 : 0);
  const date = birthDate(born.y, born.m, born.d);
  const age = date ? Math.floor((Date.now() - Date.parse(date)) / 31557600000) : null;
  const ready = [draft.name.trim().length > 1 && !!date && gender.length === 1 && !!draft.city_id, !!draft.intent && !!draft.seeking, draft.interests.length >= 3, consent.terms && consent.sensitive, true, me.data.photos.length > 0][at];
  const next = async () => {
    setError("");
    if (at === 5) return router.replace("/discover");
    if (at === 3) {
      if (!await ask(`${fa(age!)} ساله‌ای؟`, `تاریخ تولدت ${fa(Number(born.d))} ${MONTHS[Number(born.m) - 1]} ${fa(born.y)} است. تاریخ تولد و جنسیت بعداً عوض نمی‌شوند.`, "بله، درست است")) return;
      setBusy(true);
      try { client.setQueryData(["me"], await api<Me>("PUT", "/profile", { ...draft, birth_date: date, gender: gender[0], consent_terms: true, consent_sensitive: true })); } catch (e) { return setError(errorText(e)); } finally { setBusy(false); }
    }
    setStep(at + 1); window.scrollTo(0, 0);
  };
  const p = { draft, set: (d: Partial<Draft>) => setDraft((x) => ({ ...x, ...d })) };
  return (
    <main className="mx-auto grid min-h-dvh max-w-lg content-start gap-7 px-6 pt-8 pb-36">
      <div className="flex gap-1.5" role="img" aria-label={`مرحله‌ی ${fa(at + 1)} از ${fa(STEPS.length)}`}>{STEPS.map((_, i) => <span key={i} className={`h-1 grow rounded-full ${i <= at ? "gild" : "bg-stone"}`} />)}</div>
      <h1 className="text-4xl">{STEPS[at]}</h1>
      {at === 0 && <><Field label="نام یا نام مستعار" maxLength={30} value={draft.name} onChange={(e) => p.set({ name: e.target.value })} hint="لازم نیست نام خانوادگی بنویسی." />
        <div className="grid grid-cols-[1fr_1.5fr_1.2fr] gap-3"><Field label="روز تولد" inputMode="numeric" maxLength={2} value={born.d} onChange={(e) => setBorn({ ...born, d: e.target.value })} /><Select label="ماه" options={MONTHS.map((label, i) => ({ id: String(i + 1), label }))} value={born.m} onChange={(m) => setBorn({ ...born, m })} /><Field label="سال" inputMode="numeric" maxLength={4} placeholder="۱۳۷۵" value={born.y} onChange={(e) => setBorn({ ...born, y: e.target.value })} /></div>
        {age !== null && <p className="-mt-4 text-sm text-dim">{fa(age)} ساله. دیگران فقط سنت را می‌بینند.</p>}
        <Choices label="من" options={catalog.genders} value={gender} onChange={setGender} /><Select label="شهر" options={catalog.cities} value={draft.city_id} onChange={(city_id) => p.set({ city_id })} /></>}
      {at === 1 && <Goal {...p} />}{at === 2 && <Interests {...p} />}
      {at === 3 && <><About {...p} /><Prompts {...p} /><fieldset className="grid gap-3 border-t border-line pt-5">
        {([["terms", "قوانین NOBLE را می‌پذیرم و ۱۸ سال یا بیشتر دارم."], ["sensitive", "رضایت می‌دهم اینکه با چه کسی می‌خواهم آشنا شوم و جواب پرسش‌هایم درباره‌ی باورهایم، فقط برای پیشنهاد افراد پردازش شود. هر وقت بخواهم می‌توانم با حذف حساب این رضایت را پس بگیرم."]] as const).map(([k, t]) => <label key={k} className="flex cursor-pointer gap-3"><input type="checkbox" checked={consent[k]} onChange={(e) => setConsent({ ...consent, [k]: e.target.checked })} className="mt-1.5 size-5 shrink-0 accent-gold" /><span className="text-sm">{t}</span></label>)}<a href="/terms" target="_blank" className="text-sm text-gold underline underline-offset-4">خواندن قوانین و حریم خصوصی</a></fieldset></>}
      {at === 4 && <Quiz onSaved={() => { client.invalidateQueries({ queryKey: ["me"] }); setStep(5); }} />}{at === 5 && <PhotoGrid />}
      {error && <p role="alert" className="text-alert">{error}</p>}
      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-black/95 px-6 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"><div className="mx-auto flex max-w-lg gap-3">
        {at !== 4 && <Button className="grow" busy={busy} disabled={!ready} onClick={next}>{at === 5 ? "ورود به NOBLE" : at === 3 ? "ساختن پروفایل" : "ادامه"}</Button>}
        {at === 4 && <Button tone="line" className="grow" onClick={() => setStep(5)}>بعداً جواب می‌دهم</Button>}
        {at > 0 && at < 4 && <Button tone="plain" onClick={() => setStep(at - 1)}>قبلی</Button>}</div></div>
    </main>
  );
}
