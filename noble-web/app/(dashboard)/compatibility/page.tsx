"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Avatar, Breakdown, Name, Score, Where } from "@/components/person";
import { Button, Sheet, State } from "@/components/ui";
import { PersonSheet } from "@/features/person-sheet";
import { Quiz } from "@/features/profile-form";
import { api, errorText } from "@/services/api";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";

export default function Compatibility() {
  const router = useRouter();
  const client = useQueryClient();
  const [quiz, setQuiz] = useState(false);
  const [open, setOpen] = useState<Person | null>(null);
  const q = useQuery({ queryKey: ["picks"], queryFn: () => api<{ people: Person[]; answered: number; questions: number }>("GET", "/compatibility") });
  const [best, ...rest] = q.data?.people ?? [];
  return (
    <><header className="mb-6"><h1 className="text-4xl">سازگاری</h1><p className="text-dim">کسانی که بر اساس حرف‌های خودتان بیشترین همخوانی را با تو دارند. اشتراک کسی در این ترتیب اثر ندارد.</p></header>
      {q.isPending ? <State busy /> : q.isError ? <State title="بارگذاری نشد" note={errorText(q.error)}><Button onClick={() => q.refetch()}>تلاش دوباره</Button></State> : <div className="grid gap-6">
        {q.data.answered < q.data.questions && <section className="flex flex-wrap items-center gap-4 rounded-2xl bg-cream p-6 text-ink"><div className="min-w-52 grow"><h2 className="text-3xl">ارزش‌هایت را بگو</h2><p>با {fa(q.data.questions)} پرسش کوتاه، درصدها از حدس به واقعیت نزدیک‌تر می‌شوند.</p></div><Button tone="ink" onClick={() => setQuiz(true)}>{q.data.answered ? "ادامه‌ی پرسش‌ها" : "شروع پرسش‌ها"}</Button></section>}
        {!best ? <State title="هنوز کسی نیست" note="وقتی آدم‌های هم‌هدف در محدوده‌ی تو باشند، این‌جا می‌بینی‌شان." /> : <>
          <section className="grid gap-6 rounded-3xl border border-gold/40 p-6 md:grid-cols-2 md:items-center">
            <button type="button" onClick={() => setOpen(best)} className="grid justify-items-center gap-3 text-center"><span className="relative"><Avatar person={best} size={168} /><span className="absolute -bottom-4 end-0"><Score value={best.compatibility!.score} size={76} /></span></span><Name person={best} className="mt-3 text-3xl" /><span className="text-dim"><Where person={best} /></span></button>
            <Breakdown data={best.compatibility!} onUpgrade={() => router.push("/premium")} /></section>
          <ul className="divide-y divide-line">{rest.map((p) => <li key={p.id}><button type="button" onClick={() => setOpen(p)} className="flex w-full items-center gap-4 py-4 text-start"><Avatar person={p} size={64} /><span className="min-w-0 grow"><Name person={p} className="text-2xl" /><span className="block truncate text-sm text-dim"><Where person={p} /></span></span><Score value={p.compatibility!.score} size={56} /></button></li>)}</ul></>}
        {q.data.answered >= q.data.questions && <Button tone="plain" onClick={() => setQuiz(true)}>بازنگری جواب‌هایم</Button>}</div>}
      <Sheet open={quiz} onClose={() => setQuiz(false)} title="ارزش‌ها و شخصیت"><Quiz onSaved={() => { setQuiz(false); ["picks", "me", "discover"].forEach((k) => client.invalidateQueries({ queryKey: [k] })); }} /></Sheet>
      <PersonSheet person={open} onClose={() => setOpen(null)} onDone={() => q.refetch()} /></>
  );
}
