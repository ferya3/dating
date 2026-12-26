"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Field, Mark } from "@/components/ui";
import { api, errorText } from "@/services/api";
import { digits, fa } from "@/services/fa";

export default function Login() {
  const router = useRouter();
  const client = useQueryClient();
  const [identifier, setIdentifier] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);
  const send = useMutation({ mutationFn: () => api<{ retry_after: number }>("POST", "/auth/code", { identifier }), onSuccess: (r) => { setSent(true); setWait(r.retry_after); } });
  const verify = useMutation({
    mutationFn: (value: string) => api<{ new: boolean }>("POST", "/auth/verify", { identifier, code: value, device: "مرورگر" }),
    onSuccess: (r) => { client.clear(); router.replace(r.new ? "/setup" : "/discover"); }, onError: () => setCode(""),
  });
  const type = (v: string) => { const d = digits(v).replace(/\D/g, "").slice(0, 6); setCode(d); if (d.length === 6 && !verify.isPending) verify.mutate(d); };
  return (
    <main className="mx-auto grid min-h-dvh max-w-sm content-center gap-7 px-6 py-10">
      <Mark size={48} />
      {!sent ? <form className="grid gap-5" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <h1 className="text-4xl">شماره یا ایمیلت را بنویس</h1>
        <Field label="شماره‌ی موبایل یا ایمیل" dir="ltr" className="[&_input]:text-left" autoComplete="username" autoFocus value={identifier} onChange={(e) => setIdentifier(e.target.value)} error={send.isError ? errorText(send.error) : null} hint="یک کد شش‌رقمی می‌فرستیم. رمز عبور لازم نیست. برای شماره‌ی خارج از ایران، کد کشور را با + بنویس." />
        <Button type="submit" busy={send.isPending} disabled={!identifier.trim()}>فرستادن کد</Button>
      </form> : <div className="grid gap-5">
        <h1 className="text-4xl">کد را وارد کن</h1>
        <p className="text-dim">کد را به <bdi dir="ltr" className="text-cream">{identifier}</bdi> فرستادیم. آن را به هیچ‌کس نده؛ ما هم هیچ‌وقت آن را نمی‌پرسیم.</p>
        <Field label="کد شش‌رقمی" dir="ltr" className="[&_input]:text-center [&_input]:text-2xl [&_input]:tracking-[0.4em]" inputMode="numeric" autoComplete="one-time-code" autoFocus value={code} onChange={(e) => type(e.target.value)} error={verify.isError ? errorText(verify.error) : send.isError ? errorText(send.error) : null} />
        <Button busy={verify.isPending} disabled={code.length < 6} onClick={() => verify.mutate(code)}>ورود</Button>
        <div className="flex justify-between"><Button tone="plain" className="px-0" onClick={() => { setSent(false); setCode(""); verify.reset(); }}>عوض کردن شماره یا ایمیل</Button><Button tone="plain" className="px-0" disabled={wait > 0} busy={send.isPending} onClick={() => send.mutate()}>{wait > 0 ? `دوباره تا ${fa(wait)} ثانیه` : "فرستادن دوباره"}</Button></div>
      </div>}
    </main>
  );
}
