import Link from "next/link";
import { Mark, Wordmark } from "@/components/ui";

export default function Welcome() {
  return (
    <main className="relative isolate grid min-h-dvh overflow-hidden px-6 py-8 lg:grid-cols-2 lg:px-16">
      <svg viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute inset-0 -z-10 size-full opacity-55 lg:start-auto lg:end-0 lg:w-[62%] lg:opacity-90">
        <defs><linearGradient id="hero" x2="1" y2="1"><stop stopColor="#c4281f" stopOpacity=".75" /><stop offset="1" stopColor="#7d130f" stopOpacity=".05" /></linearGradient></defs>
        <g fill="none" stroke="url(#hero)">{Array.from({ length: 11 }, (_, i) => { const k = 90 + i * 46; return <g key={i} strokeWidth={i === 3 ? 2 : 0.8}><path d={`M210 ${330 - k} ${210 + k * 0.66} 330 210 ${330 + k} ${210 - k * 0.66} 330Z`} /><path d={`M390 ${330 - k} ${390 + k * 0.66} 330 390 ${330 + k} ${390 - k * 0.66} 330Z`} /></g>; })}</g>
      </svg>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black via-black/75 to-transparent lg:bg-gradient-to-l lg:from-black lg:from-35% lg:via-black/40" />
      <header className="flex items-center gap-4 self-start lg:col-start-1 lg:row-start-1"><Mark size={38} /><Wordmark /></header>
      <div className="rise grid max-w-md content-end gap-6 justify-self-center lg:col-start-1 lg:row-start-1 lg:content-center lg:justify-self-start">
        <h1 className="text-6xl leading-[1.12] sm:text-7xl">آشنایی با کسی که به تو می‌آید.</h1>
        <p className="text-lg leading-loose text-cream/80">هدفت را بگو، چند پرسش را جواب بده و ببین با چه کسانی واقعاً هم‌مسیری. برای آشنایی یا برای ازدواج.</p>
        <Link href="/login" className="red-fill grid min-h-14 place-items-center rounded-full text-lg font-bold transition hover:brightness-110">ورود یا ثبت‌نام</Link>
        <p className="text-sm text-dim">فقط برای ۱۸ سال به بالا. موقعیت مکانی‌ات را نمی‌گیریم؛ فقط شهرت را می‌پرسیم. <Link href="/terms" className="underline underline-offset-4 hover:text-cream">قوانین و حریم خصوصی</Link></p>
      </div>
    </main>
  );
}
