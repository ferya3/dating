"use client";
import { ChevronDown, LoaderCircle, X, type LucideIcon } from "lucide-react";
import { useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { fa } from "@/services/fa";
import type { Option } from "@/services/types";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Two diamonds that overlap: two people, one shared space. */
export function Mark({ size = 40 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="16 14 68 72" aria-hidden>
      <defs><linearGradient id={id} x2="1" y2="1"><stop stopColor="#c4281f" /><stop offset=".5" stopColor="#b3231b" /><stop offset="1" stopColor="#7d130f" /></linearGradient></defs>
      <g fill="none" stroke={`url(#${id})`} strokeWidth="3"><path d="M41 20 61 50 41 80 21 50Z" /><path d="M59 20 79 50 59 80 39 50Z" /></g>
    </svg>
  );
}
export const Wordmark = ({ className = "text-3xl" }: { className?: string }) => <span dir="ltr" className={cx("font-mark font-medium tracking-[0.14em] text-accent [margin-inline-end:-0.14em]", className)}>NOBLE</span>;

type Tone = "accent" | "line" | "plain" | "danger";
const TONES: Record<Tone, string> = {
  accent: "red-fill font-bold hover:brightness-110", line: "border border-accent/75 font-bold text-accent hover:bg-accent/10", plain: "text-dim hover:text-cream",
  danger: "border border-alert/50 text-alert hover:bg-alert/10",
};
export function Button({ tone = "accent", icon: Icon, busy, children, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; icon?: LucideIcon; busy?: boolean }) {
  return (
    <button type="button" {...p} disabled={p.disabled || busy} aria-busy={busy} className={cx("inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 transition active:scale-[0.98] disabled:opacity-45", TONES[tone], className)}>
      {busy ? <LoaderCircle className="size-5 animate-spin" aria-label="در حال انجام" /> : <>{Icon && <Icon className="size-[1.15rem] shrink-0" aria-hidden />}{children}</>}
    </button>
  );
}
export function Round({ label, icon: Icon, size = 48, accent, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: LucideIcon; size?: number; accent?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} {...p} style={{ width: size, height: size }} className={cx("inline-grid shrink-0 place-items-center rounded-full transition active:scale-95 disabled:opacity-35", accent ? "red-fill hover:brightness-110" : "bg-stone/90 text-cream hover:bg-stone", className)}>
      <Icon style={{ width: size * 0.42, height: size * 0.42 }} aria-hidden />
    </button>
  );
}

const box = "w-full rounded-2xl border bg-coal px-4 py-3 text-cream placeholder:text-dim/80 outline-none transition focus:border-accent aria-invalid:border-alert border-line";
type FieldProps = { label: string; hint?: string; error?: string | null };
export function Field({ label, hint, error, className, ...p }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <div className={cx("grid content-start gap-1.5", className)}><label htmlFor={id} className="text-sm text-dim">{label}</label><input id={id} aria-invalid={!!error} aria-describedby={`${id}h`} className={box} {...p} /><Hint id={`${id}h`} hint={hint} error={error} /></div>;
}
export function Area({ label, hint, error, value, maxLength, ...p }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const id = useId();
  return <div className="grid gap-1.5"><label htmlFor={id} className="flex justify-between text-sm text-dim"><span>{label}</span>{maxLength && <span>{fa(maxLength - value.length)}</span>}</label><textarea id={id} rows={3} value={value} maxLength={maxLength} aria-invalid={!!error} aria-describedby={`${id}h`} className={cx(box, "resize-none")} {...p} /><Hint id={`${id}h`} hint={hint} error={error} /></div>;
}
const Hint = ({ id, hint, error }: { id: string; hint?: string; error?: string | null }) => (error || hint) ? <p id={id} role={error ? "alert" : undefined} className={cx("text-sm", error ? "text-alert" : "text-dim")}>{error || hint}</p> : null;
export function Select({ label, options, value, onChange, empty, className }: { label: string; options: Option[]; value: string | null; onChange: (v: string) => void; empty?: string; className?: string }) {
  const id = useId();
  return (
    <div className={cx("grid content-start gap-1.5", className)}><label htmlFor={id} className="text-sm text-dim">{label}</label>
      <div className="relative"><select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className={cx(box, "appearance-none pe-10", !value && "text-dim")}>
        <option value="" disabled={empty === undefined}>{empty ?? "انتخاب کن"}</option>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-5 -translate-y-1/2 text-dim" aria-hidden /></div></div>
  );
}
export function Choices({ label, options, value, onChange, max = 1, note }: { label: string; options: Option[]; value: string[]; onChange: (v: string[]) => void; max?: number; note?: string }) {
  return (
    <fieldset className="grid gap-2.5"><legend className="mb-2.5 text-sm text-dim">{label}</legend>
      <div className="flex flex-wrap gap-2">{options.map((o) => {
        const on = value.includes(o.id);
        return <button key={o.id} type="button" role="checkbox" aria-checked={on} disabled={!on && max > 1 && value.length >= max} onClick={() => onChange(on ? value.filter((v) => v !== o.id) : max === 1 ? [o.id] : [...value, o.id])}
          className={cx("min-h-11 rounded-full border px-4 text-sm transition disabled:opacity-40", on ? "red-fill border-transparent font-bold" : "border-line text-cream hover:border-accent/60")}>{o.label}</button>;
      })}</div>{note && <p className="text-sm text-dim">{note}</p>}</fieldset>
  );
}
export function Toggle({ title, note, checked, onChange }: { title: string; note?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-4 py-3.5 text-start">
      <span className="grow"><span className="block">{title}</span>{note && <span className="block text-sm leading-relaxed text-dim">{note}</span>}</span>
      <span className={cx("flex h-7 w-12 shrink-0 rounded-full p-1 transition", checked ? "red-fill justify-end" : "bg-stone")}><span className={cx("size-5 rounded-full", checked ? "bg-ink" : "bg-dim")} /></span>
    </button>
  );
}
export const Tag = ({ children, accent }: { children: ReactNode; accent?: boolean }) => <span className={cx("inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 text-sm", accent ? "border-accent/50 text-accent" : "border-line text-cream/90")}>{children}</span>;
export const Panel = ({ title, children }: { title?: string; children: ReactNode }) => <section>{title && <h2 className="mb-1 text-2xl">{title}</h2>}<div className="divide-y divide-line border-y border-line">{children}</div></section>;
export function State({ title, note, children, busy }: { title?: string; note?: ReactNode; children?: ReactNode; busy?: boolean }) {
  if (busy) return <div className="grid min-h-[55dvh] place-items-center"><LoaderCircle className="size-8 animate-spin text-accent" aria-label="در حال بارگذاری" /></div>;
  return <div className="mx-auto grid min-h-[55dvh] max-w-sm content-center justify-items-center gap-3 text-center"><Mark size={52} /><h2 className="mt-2 text-3xl">{title}</h2>{note && <p className="text-dim">{note}</p>}{children && <div className="mt-3">{children}</div>}</div>;
}

/** The browser's own dialog: focus stays inside and Escape closes it. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto mb-0 w-full max-w-lg rounded-t-3xl border border-line bg-[#141415] text-cream backdrop:bg-black/75 sm:mb-auto sm:rounded-3xl">
      {open && <div className="rise max-h-[88dvh] overflow-y-auto"><div className="grid gap-5 p-6"><div className="flex items-center justify-between gap-4"><h2 id={id} className="text-3xl">{title}</h2><Round label="بستن" icon={X} size={40} onClick={onClose} /></div>{children}</div></div>}
    </dialog>
  );
}
