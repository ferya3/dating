"use client";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { Details, Name, Photo, Where } from "@/components/person";
import { Button, State } from "@/components/ui";
import { api, errorText } from "@/services/api";
import type { Person } from "@/services/types";

export default function PersonPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const q = useQuery({ queryKey: ["person", id], queryFn: () => api<Person>("GET", `/people/${id}`) });
  if (q.isPending) return <State busy />;
  if (q.isError) return <State title="این پروفایل در دسترس نیست" note={errorText(q.error)}><Button onClick={() => router.back()}>برگشت</Button></State>;
  return (
    <article className="lg:grid lg:grid-cols-[minmax(0,24rem)_1fr] lg:gap-10"><div className="relative aspect-[4/5] overflow-hidden rounded-3xl"><Photo url={q.data.photos[0]} alt={`عکس ${q.data.name}`} /><div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black p-6 pt-20"><Name person={q.data} className="text-4xl" /><p><Where person={q.data} /></p></div></div>
      <div className="px-1 pt-7"><Details person={q.data} onUpgrade={() => router.push("/premium")} /><Button tone="line" className="mt-8 w-full" onClick={() => router.back()}>برگشت به گفتگو</Button></div></article>
  );
}
