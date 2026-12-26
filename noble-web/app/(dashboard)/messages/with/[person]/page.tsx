"use client";
import { useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button, State } from "@/components/ui";
import { Chat } from "@/features/chat";
import { useConversations } from "@/hooks/data";
import { api, errorText } from "@/services/api";
import type { Person } from "@/services/types";

/** Writing to someone: the conversation we have, or an empty one that opens with the first message. */
export default function WriteTo() {
  const { person: id } = useParams<{ person: string }>();
  const router = useRouter();
  const list = useConversations();
  const known = list.data?.find((c) => c.person.id === id)?.id;
  const q = useQuery({ queryKey: ["person", id], queryFn: () => api<Person>("GET", `/people/${id}`) });
  useEffect(() => { if (known) router.replace(`/messages/${known}`); }, [known, router]);
  if (q.isError) return <State title="این پروفایل در دسترس نیست" note={errorText(q.error)}><Button onClick={() => router.back()}>برگشت</Button></State>;
  if (list.isPending || q.isPending || known) return <State busy />;
  return <Chat id={null} person={q.data} />;
}
