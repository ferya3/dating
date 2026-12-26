"use client";
import { useSyncExternalStore } from "react";
import { Button, Sheet } from "./ui";

type Request = { title: string; text?: string; yes: string; no?: string; danger?: boolean; done: (ok: boolean) => void };
let current: Request | null = null;
const watchers = new Set<() => void>();
const set = (r: Request | null) => { current = r; watchers.forEach((w) => w()); };

export const ask = (title: string, text: string, yes: string, danger = false) => new Promise<boolean>((done) => set({ title, text, yes, no: "نه، برگرد", danger, done }));
export const tell = (title: string, text?: string) => new Promise<boolean>((done) => set({ title, text, yes: "باشه", done }));

export function DialogHost() {
  const r = useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => current, () => null);
  const end = (ok: boolean) => { r?.done(ok); if (current === r) set(null); };
  return (
    <Sheet open={!!r} onClose={() => end(false)} title={r?.title ?? ""}>
      {r?.text && <p className="text-dim">{r.text}</p>}
      <div className="flex gap-3"><Button className="grow" tone={r?.danger ? "danger" : "accent"} onClick={() => end(true)}>{r?.yes}</Button>{r?.no && <Button tone="plain" onClick={() => end(false)}>{r.no}</Button>}</div>
    </Sheet>
  );
}
