"use client";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Select } from "@/components/ui";
import { About, Goal, Interests, PhotoGrid, Prompts, type Draft } from "@/features/profile-form";
import { useCatalog, useMe } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import type { Me } from "@/services/types";

export default function Edit() {
  const me = useMe().data!;
  const p = me.profile!;
  const catalog = useCatalog();
  const client = useQueryClient();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>({ name: p.name, bio: p.bio, height: p.height, education: p.education, job: p.job, smoking: p.smoking, marital: p.marital, children: p.children, prompts: p.prompts, interests: p.interests, intent: p.intent, city_id: p.city_id, seeking: me.preferences!.seeking });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (d: Partial<Draft>) => setDraft((x) => ({ ...x, ...d }));
  const save = async () => { setBusy(true); setError(""); try { client.setQueryData(["me"], await api<Me>("PUT", "/profile", { ...draft, prompts: draft.prompts.filter((x) => x.answer.trim()) })); ["discover", "picks"].forEach((k) => client.invalidateQueries({ queryKey: [k] })); router.push("/profile"); } catch (e) { setError(errorText(e)); setBusy(false); } };
  return (
    <div className="mx-auto grid max-w-xl gap-7"><h1 className="text-4xl">ویرایش پروفایل</h1><PhotoGrid />
      <div className="grid gap-4 sm:grid-cols-2"><Field label="نام یا نام مستعار" maxLength={30} value={draft.name} onChange={(e) => set({ name: e.target.value })} /><Select label="شهر" options={catalog?.cities ?? []} value={draft.city_id} onChange={(city_id) => set({ city_id })} /></div>
      <About draft={draft} set={set} /><Prompts draft={draft} set={set} /><Goal draft={draft} set={set} /><Interests draft={draft} set={set} />
      <div className="sticky bottom-20 grid gap-2 bg-black py-3 lg:bottom-0">{error && <p role="alert" className="text-alert">{error}</p>}<Button busy={busy} disabled={!draft.intent || !draft.seeking || draft.name.trim().length < 2} onClick={save}>ذخیره</Button></div></div>
  );
}
