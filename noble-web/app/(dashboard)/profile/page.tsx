"use client";
import { BadgeCheck, ChevronLeft, Crown, PenLine, Settings, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/person";
import { useLabel, useMe, usePlace } from "@/hooks/data";
import { fa, fullDate } from "@/services/fa";

export default function Profile() {
  const me = useMe().data!;
  const label = useLabel();
  const place = usePlace();
  const p = me.profile!;
  const paid = me.subscription.tier !== "free";
  const rows: [string, LucideIcon, string, string][] = [["/profile/edit", PenLine, "ویرایش پروفایل", "عکس‌ها، معرفی، پرسش‌ها"],
    ["/settings#verify", BadgeCheck, "تأیید هویت با سلفی", { verified: "تأیید شده", pending: "در حال بررسی", none: "نشان اعتماد کنار نامت" }[me.verification]], ["/settings", Settings, "تنظیمات و حریم خصوصی", "فیلترها، دستگاه‌ها، داده‌ها، حذف حساب"],
    ...(me.role !== "member" ? [["/admin", ShieldCheck, "پنل مدیریت", "بررسی عکس‌ها و گزارش‌ها"] as [string, LucideIcon, string, string]] : [])];
  return (
    <div className="mx-auto max-w-xl">
      <div className="grid justify-items-center gap-3 py-5 text-center"><Avatar size={148} person={{ name: p.name, photos: me.photos[0] ? [me.photos[0].url] : [] }} /><h1 className="text-4xl">{p.name}، {fa(me.age!)}</h1><p className="-mt-2 text-dim">{place(p.city_id)} · {label("intents", p.intent)}</p></div>
      {me.warnings > 0 && <p className="mb-5 rounded-xl border border-alert/50 p-4 text-sm">تا حالا {fa(me.warnings)} تذکر گرفته‌ای. تکرار تخلف به بسته شدن حساب می‌رسد.</p>}
      <Link href="/premium" className={`mb-6 flex items-center gap-4 rounded-2xl p-5 transition ${paid ? "border border-accent/50" : "red-fill hover:brightness-105"}`}><Crown className="size-8 shrink-0" strokeWidth={1.5} aria-hidden /><span className="grow"><span className="block font-display text-2xl font-semibold">{paid ? `اشتراک ${me.subscription.tier === "elite" ? "Elite" : "Premium"}` : "NOBLE Premium"}</span><span className="block text-sm">{paid ? `تا ${fullDate(me.subscription.until!)}` : "پسند نامحدود، دیدن همه‌ی علاقه‌مندان و جزئیات سازگاری"}</span></span><ChevronLeft className="size-5" aria-hidden /></Link>
      <ul className="divide-y divide-line border-y border-line">{rows.map(([href, Icon, title, note]) => <li key={href}><Link href={href} className="flex items-center gap-4 py-4 hover:text-accent"><Icon className="size-6 shrink-0 text-accent" strokeWidth={1.6} aria-hidden /><span className="grow"><span className="block">{title}</span><span className="block text-sm text-dim">{note}</span></span><ChevronLeft className="size-5 text-dim" aria-hidden /></Link></li>)}</ul>
    </div>
  );
}
