<div dir="rtl">

# بک‌اند NOBLE (Laravel، Modular Monolith)

هر بخش در `app/Modules` است: Authentication، Users، Profiles، Discovery، Matching، Messaging، Subscriptions، Payments، Verification، Moderation، Notifications. قیمت‌ها، سقف‌ها و وزن‌های سازگاری در `config/noble.php`، فهرست‌ها و پرسش‌ها در `config/catalog.php`.

## اجرای همه‌چیز با Docker

</div>

```bash
cp docker/env.example docker/.env      # رازها را با دستورهای داخل فایل پر کن
```

```bash
docker compose --env-file docker/.env up -d --build
```

```bash
docker compose --env-file docker/.env exec app php artisan db:seed --force        # ۱۲ آدم ساختگی، فقط برای آزمایش
```

```bash
docker compose --env-file docker/.env exec app php artisan noble:staff 09000000012 --admin   # رمز و کلید Google پنل /admin؛ بدون شماره، فهرست مدیرها
```

<div dir="rtl">

سپس http://localhost:8088. شماره‌های آزمایشی `09000000001` تا `09000000012` هستند و کد ورود در `docker compose logs app` نوشته می‌شود.

سرویس‌ها: nginx (تنها در ورودی)، web، app (php-fpm)، worker، scheduler، reverb، db (PostGIS)، redis، migrate.

## اجرای مستقیم

</div>

```bash
composer install && cp .env.example .env && php artisan key:generate
php artisan migrate --seed && php artisan serve
php artisan queue:work      # پنجره‌ی دوم
php artisan reverb:start    # پنجره‌ی سوم
php artisan test
```

<div dir="rtl">

## استقرار واقعی

1. بخش production را در `docker/.env` جایگزین کن و گواهی TLS را در `docker/certs` بگذار.
2. پیامک (Kavenegar)، ایمیل (SMTP) و درگاه (Stripe یا Zarinpal) را تنظیم کن. با `APP_ENV=production` اگر هرکدام آزمایشی مانده باشد، برنامه عمداً بالا نمی‌آید.
3. **`APP_KEY` و `HASH_KEY` را جدا از پایگاه داده پشتیبان بگیر.** بدون `APP_KEY` شماره‌ها و پیام‌ها خوانا نیستند؛ با عوض شدن `HASH_KEY` هیچ‌کس نمی‌تواند وارد شود.
4. از volumeهای `db` و `media` پشتیبان بگیر، یا `MEDIA_DISK=s3`.

## سازگاری

اول شرط‌های قطعی (سن، جنسیت، هدف ناسازگار، فاصله، خط قرمزها، مسدودی) اعمال می‌شود، بعد امتیاز: هدف ۲۵، علاقه ۲۰، ارزش و شخصیت ۲۰، فاصله ۱۵، سبک زندگی ۱۰، سن ۱۰. بخشی که داده‌اش نیست از وزن کنار می‌رود و عدد ساختگی نمی‌گیرد.

## پیام

برای شروع گفتگو پسند لازم نیست. هر عضو روزانه با حداکثر `new_conversations_per_day` آدم تازه (در `config/noble.php`) گفتگو شروع می‌کند، و به هر کس **فقط یک پیام** می‌رسد تا وقتی که جواب بدهد؛ بعد از جواب، گفتگو برای هر دو باز است. عکس خصوصی فقط بعد از پسند دوطرفه واضح می‌شود.

## محدودیت‌های فعلی

- پیام‌ها در پایگاه داده رمزشده‌اند ولی رمزنگاری سرتاسری ندارند؛ سرور برای رسیدگی به گزارش می‌تواند آن‌ها را بخواند.
- تأیید هویت را یک انسان انجام می‌دهد، نه تشخیص خودکار چهره.
- اشتراک خودکار تمدید نمی‌شود. تماس صوتی و تصویری، چندزبانگی و تبلیغات در فاز ۴ سند است و پیاده نشده.
- پیامک، SMTP، Stripe، Zarinpal و S3 با حساب واقعی آزمایش نشده‌اند.

</div>
