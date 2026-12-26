<div dir="rtl">

# وب و پنل مدیریت NOBLE (Next.js)

مرورگر فقط با همین سرور حرف می‌زند. مسیر `app/api/[...path]` درخواست را به Laravel می‌رساند و توکن را از کوکی httpOnly اضافه می‌کند؛ هیچ اسکریپتی در صفحه توکن را نمی‌بیند.

</div>

```bash
cp .env.example .env.local
npm ci && npm run dev        # http://localhost:3000 ، با API روی پورت 8000 و Reverb روی 8080
npx tsc --noEmit && npm run build
```

<div dir="rtl">

- `app/(auth)` خوش‌آمد، ورود و ساخت پروفایل. `app/(dashboard)` پنج بخش اصلی. `app/admin` پنل مدیریت.
- برای اجرای `npm start` روی http محلی باید `INSECURE_COOKIES=1` باشد. در محیط واقعی هرگز.
- متن `app/terms` پیش‌نویس است و باید یک وکیل آن را ببیند.

</div>
