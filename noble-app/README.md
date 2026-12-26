<div dir="rtl">

# اپ موبایل NOBLE (Flutter)

یک کد برای Android و iOS، فارسی و راست‌به‌چپ. همه‌ی داده از همان API نسخه‌ی وب می‌آید.

</div>

```bash
flutter pub get
flutter analyze && flutter test
flutter run --dart-define=SITE_URL=http://10.0.2.2:8088   # شبیه‌ساز Android با استک محلی Docker
flutter build appbundle --release --dart-define=SITE_URL=https://noble.example
```

<div dir="rtl">

- نشانی `SITE_URL` هم API است، هم سوکت و هم صفحه‌های وب. نسخه‌ی release فقط با `https` بالا می‌آید.
- Android در نسخه‌ی release اتصال بدون TLS را رد می‌کند؛ برای استک محلی از `flutter run` (debug) استفاده کن.
- کلید امضای Android در `android/key.properties` با `storeFile`، `storePassword`، `keyAlias` و `keyPassword` می‌آید. این فایل در git نیست. بدون آن، خروجی فقط برای آزمایش امضا می‌شود.
- توکن ورود در Keystore / Keychain است. در Android اسکرین‌شات و پیش‌نمایش پنجره بسته است؛ iOS اجازه‌ی بستن اسکرین‌شات را نمی‌دهد.

## پیش از انتشار

- **پرداخت در اپ:** Apple و Google معمولاً برای اشتراک دیجیتال، پرداخت درون‌برنامه‌ای خودشان را می‌خواهند. اپ فعلاً صفحه‌ی بانک را در مرورگر باز می‌کند. برای انتشار در این دو فروشگاه باید StoreKit / Play Billing اضافه شود یا خرید از اپ برداشته شود.
- **اعلان بیرون از اپ** (FCM/APNs) پیاده نشده است.
- شناسه‌ی `app.noble.noble` موقتی است، مثل خود نام NOBLE.

</div>
