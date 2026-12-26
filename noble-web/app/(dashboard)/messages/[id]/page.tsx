"use client";
import { useParams, useRouter } from "next/navigation";
import { Button, State } from "@/components/ui";
import { Chat } from "@/features/chat";
import { useConversations } from "@/hooks/data";

export default function Conversation() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const list = useConversations();
  const talk = list.data?.find((c) => c.id === id);
  if (list.isPending) return <State busy />;
  if (!talk) return <State title="این گفتگو بسته شده" note="ممکن است یکی از شما آن را تمام کرده باشد."><Button onClick={() => router.replace("/messages")}>برگشت به پیام‌ها</Button></State>;
  return <Chat id={id} person={talk.person} />;
}
