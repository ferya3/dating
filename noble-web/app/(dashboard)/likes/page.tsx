"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PeopleGrid } from "@/components/grid";
import { Button, Mark, State } from "@/components/ui";
import { PersonSheet } from "@/features/person-sheet";
import { useLikes } from "@/hooks/data";
import { errorText } from "@/services/api";
import { fa } from "@/services/fa";
import type { Person } from "@/services/types";

export default function Likes() {
  const router = useRouter();
  const q = useLikes();
  const [open, setOpen] = useState<Person | null>(null);
  const locked = q.data ? q.data.total - q.data.people.length : 0;
  return (
    <><h1 className="mb-5 text-4xl">علاقه‌ها</h1>
      {q.isPending ? <State busy /> : q.isError ? <State title="بارگذاری نشد" note={errorText(q.error)}><Button onClick={() => q.refetch()}>تلاش دوباره</Button></State>
        : !q.data.total ? <State title="هنوز پسندی نرسیده" note="جواب دادن به یکی دو پرسش در پروفایلت، شروع گفتگو را برای دیگران آسان‌تر می‌کند."><Button tone="line" onClick={() => router.push("/profile/edit")}>کامل کردن پروفایل</Button></State>
          : <div className="grid gap-5"><PeopleGrid people={q.data.people} onOpen={setOpen} />
            {locked > 0 && <section className="flex flex-wrap items-center gap-5 rounded-2xl border border-accent/40 p-6"><Mark size={46} /><div className="min-w-52 grow"><h2 className="text-2xl">{fa(locked)} نفر دیگر تو را پسندیده‌اند</h2><p className="text-dim">هر روز یکی را رایگان نشانت می‌دهیم. با اشتراک ویژه همه را یکجا می‌بینی.</p></div><Button onClick={() => router.push("/premium")}>دیدن همه</Button></section>}</div>}
      <PersonSheet person={open} onClose={() => setOpen(null)} onDone={() => q.refetch()} /></>
  );
}
