"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Flag, Heart, Lock, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ask, tell } from "@/components/dialog";
import { Avatar } from "@/components/person";
import { Area, Button, Choices, Mark, Sheet } from "@/components/ui";
import { useCatalog } from "@/hooks/data";
import { api, ApiError, errorText } from "@/services/api";
import type { Match, Person } from "@/services/types";

/** Shows an error; one that a subscription would lift offers the way there. */
export function useProblem() {
  const router = useRouter();
  return async (e: unknown) => {
    if (e instanceof ApiError && e.status === 402) { if (await ask("با اشتراک ویژه", e.message, "دیدن اشتراک‌ها")) router.push("/premium"); }
    else await tell("نشد", errorText(e));
  };
}

export function useSwipe(done: (person: Person, kind: "like" | "pass") => void) {
  const client = useQueryClient();
  const problem = useProblem();
  const [match, setMatch] = useState<Match | null>(null);
  const swipe = useMutation({
    mutationFn: (v: { person: Person; kind: "like" | "pass"; note?: string }) => api<{ match: Match | null; likes_left: number | null }>("POST", "/likes", { user_id: v.person.id, kind: v.kind, note: v.note || undefined }),
    onSuccess: (r, v) => { if (r.match) { setMatch(r.match); client.invalidateQueries({ queryKey: ["conversations"] }); } client.invalidateQueries({ queryKey: ["likes"] }); done(v.person, v.kind); },
    onError: problem,
  });
  return { swipe, match, clear: () => setMatch(null) };
}

export function LikeSheet({ person, onClose, onSend, busy }: { person: Person | null; onClose: () => void; onSend: (note: string) => void; busy: boolean }) {
  return <Sheet open={!!person} onClose={onClose} title={`پسندیدن ${person?.name ?? ""}`}>{person && <LikeForm person={person} onSend={onSend} busy={busy} />}</Sheet>;
}
function LikeForm({ person, onSend, busy }: { person: Person; onSend: (note: string) => void; busy: boolean }) {
  const [note, setNote] = useState("");
  return <><Area label="یک جمله برای شروع (اختیاری)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} hint={`${person.name} این را کنار پسندت می‌بیند.`} /><Button icon={Heart} busy={busy} onClick={() => onSend(note.trim())}>{note.trim() ? "فرستادن با یادداشت" : "فرستادن پسند"}</Button></>;
}

export function MatchSheet({ match, onClose }: { match: Match | null; onClose: () => void }) {
  const router = useRouter();
  return (
    <Sheet open={!!match} onClose={onClose} title="هر دو پسندیدید">{match && <div className="grid justify-items-center gap-4 text-center">
      <div className="relative"><Avatar person={match.person} size={150} /><span className="absolute -bottom-3 start-1/2 grid size-12 translate-x-1/2 place-items-center rounded-full border border-accent/50 bg-black"><Mark size={26} /></span></div>
      <p className="mt-3 text-dim">حالا می‌توانی با {match.person.name} حرف بزنی.</p>
      <Button className="w-full" onClick={() => { onClose(); router.push(`/messages/${match.conversation_id}`); }}>شروع گفتگو</Button><Button tone="plain" onClick={onClose}>بعداً</Button></div>}
    </Sheet>
  );
}

export function SafetySheet({ person, open, onClose, onGone, conversationId }: { person: Person; open: boolean; onClose: () => void; onGone: () => void; conversationId?: string }) {
  const catalog = useCatalog();
  const client = useQueryClient();
  const problem = useProblem();
  const [reporting, setReporting] = useState(false);
  const [category, setCategory] = useState<string[]>([]);
  const [details, setDetails] = useState("");
  const close = () => { setReporting(false); setCategory([]); setDetails(""); onClose(); };
  const act = useMutation({ mutationFn: (f: () => Promise<unknown>) => f(), onSuccess: () => { close(); client.invalidateQueries({ queryKey: ["conversations"] }); client.invalidateQueries({ queryKey: ["likes"] }); onGone(); }, onError: problem });
  return (
    <Sheet open={open} onClose={close} title={reporting ? `گزارش ${person.name}` : person.name}>
      {reporting ? <>
        <Choices label="چه مشکلی بود؟" options={catalog?.report_categories ?? []} value={category} onChange={setCategory} />
        <Area label="چه اتفاقی افتاد؟ (اختیاری)" value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} hint="به او نمی‌گوییم چه کسی گزارش داده. اگر گفتگو داشته‌اید، ۵۰ پیام آخر برای بررسی همراه گزارش می‌رود." />
        <Button tone="danger" icon={Flag} disabled={!category.length} busy={act.isPending} onClick={() => act.mutate(async () => { await api("POST", "/reports", { user_id: person.id, category: category[0], details }); tell("گزارشت رسید", "او دیگر تو را نمی‌بیند. همکاران ما گزارش را بررسی می‌کنند."); })}>گزارش و مسدود کردن</Button>
      </> : <div className="grid gap-3">
        <Button tone="line" icon={Flag} onClick={() => setReporting(true)}>گزارش و مسدود کردن</Button>
        <Button tone="line" icon={UserX} onClick={async () => { close(); if (await ask(`${person.name} مسدود شود؟`, "دیگر همدیگر را نمی‌بینید و گفتگویتان بسته می‌شود.", "مسدود کن", true)) act.mutate(() => api("POST", "/blocks", { user_id: person.id })); }}>مسدود کردن</Button>
        {conversationId && <Button tone="line" icon={Lock} onClick={async () => { close(); if (await ask("گفتگو تمام شود؟", "پیام‌ها برای هر دو نفر بسته می‌شوند و برنمی‌گردند.", "تمام کن", true)) act.mutate(() => api("DELETE", `/conversations/${conversationId}`)); }}>پایان دادن به گفتگو</Button>}
      </div>}
    </Sheet>
  );
}
