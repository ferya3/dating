"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { PeopleGrid } from "@/components/grid";
import { Button, Select, State, Toggle } from "@/components/ui";
import { PersonSheet } from "@/features/person-sheet";
import { useProblem } from "@/features/actions";
import { useCatalog } from "@/hooks/data";
import { api, ApiError, errorText } from "@/services/api";
import type { Person } from "@/services/types";

export default function Search() {
  const c = useCatalog();
  const problem = useProblem();
  const [f, setF] = useState<Record<string, string>>({});
  const [open, setOpen] = useState<Person | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const q = useInfiniteQuery({
    queryKey: ["search", f], initialPageParam: 1, getNextPageParam: (last: { people: Person[]; more: boolean }, all) => (last.more ? all.length + 1 : undefined),
    queryFn: ({ pageParam }) => api<{ people: Person[]; more: boolean }>("GET", `/search?${new URLSearchParams({ ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)), page: String(pageParam) })}`),
  });
  const paid = q.error instanceof ApiError && q.error.status === 402;
  useEffect(() => { if (paid) { problem(q.error); setF(({ education: _e, marital: _m, verified: _v, ...rest }) => rest); } }, [paid]); // eslint-disable-line react-hooks/exhaustive-deps
  const people = (q.data?.pages.flatMap((p) => p.people) ?? []).filter((p) => !gone.includes(p.id));
  const select = (key: string, label: string, group: "intents" | "interests" | "education" | "marital") => <Select label={label} empty="همه" options={c?.[group] ?? []} value={f[key] ?? ""} onChange={(v) => setF({ ...f, [key]: v })} />;
  return (
    <><h1 className="mb-5 text-4xl">جست‌وجو</h1>
      <div className="mb-2 grid grid-cols-2 gap-3 md:grid-cols-3">
        <Select label="استان" empty="همه" options={c?.provinces ?? []} value={f.province ?? ""} onChange={(province) => setF({ ...f, province, city_id: "" })} />
        <Select label="شهر" empty={f.province ? "همه" : "اول استان"} options={c?.cities.filter((o) => o.province === f.province) ?? []} value={f.city_id ?? ""} onChange={(city_id) => setF({ ...f, city_id })} />
        {select("intent", "هدف", "intents")}{select("interest", "علاقه", "interests")}{select("education", "تحصیلات", "education")}{select("marital", "وضعیت تأهل", "marital")}</div>
      <div className="mb-5"><Toggle title="فقط هویت‌های تأییدشده" checked={f.verified === "1"} onChange={(v) => setF({ ...f, verified: v ? "1" : "" })} /></div>
      {q.isPending || paid ? <State busy /> : q.isError ? <State title="بارگذاری نشد" note={errorText(q.error)}><Button onClick={() => q.refetch()}>تلاش دوباره</Button></State>
        : !people.length ? <State title="کسی پیدا نشد" note="محدوده‌ی سن و فاصله از تنظیماتت هم در جست‌وجو اثر دارد." /> : <div className="grid gap-5"><PeopleGrid people={people} onOpen={setOpen} />{q.hasNextPage && <Button tone="line" busy={q.isFetchingNextPage} onClick={() => q.fetchNextPage()}>بیشتر</Button>}</div>}
      <PersonSheet person={open} onClose={() => setOpen(null)} onDone={(id) => setGone([...gone, id])} /></>
  );
}
