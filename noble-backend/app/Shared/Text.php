<?php

namespace App\Shared;

class Text
{
    /** Persian/Arabic digits to ASCII, Arabic kaf/yeh to Persian, and no zero-width characters used to dodge filters. */
    public static function normalize(string $s): string
    {
        $s = strtr($s, array_combine(
            ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹', '٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', 'ي', 'ك'],
            ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'ی', 'ک']));

        return preg_replace('/[\x{200b}-\x{200f}\x{202a}-\x{202e}\x{2060}-\x{2069}\x{feff}\x{0640}]/u', '', $s);
    }

    /** Drops control and bidi-override characters that can disguise text; keeps ZWNJ, which Persian needs. */
    public static function clean(?string $s): string
    {
        return trim(preg_replace('/[\x{0000}-\x{0009}\x{000b}-\x{001f}\x{007f}\x{200b}\x{200e}\x{200f}\x{202a}-\x{202e}\x{2060}-\x{2069}\x{feff}]/u', '', $s ?? ''));
    }

    private const MONEY = '/(?:^|[^آ-ی])(کارت به کارت|شماره کارت|شماره شبا|واریز|حواله|قرض|وام|تتر|بیت ?کوین|رمز ?ارز|ارز دیجیتال|سرمایه ?گذاری|گیفت ?کارت|پول (بفرست|لازم|بده|بزن)|usdt|bitcoin|crypto|gift ?card|western union|paypal)(?=$|[^آ-ی])/iu';

    private const LINK = '/(https?:\/\/|www\.|t\.me\/|\b[a-z0-9-]{2,}\.(com|ir|net|org|me|io|xyz|info|site|online|link|app|top|de)\b)/iu';

    private const CONTACT = '/(@[a-z0-9_.]{4,}|تلگرام|واتساپ|واتس اپ|اینستا|telegram|whatsapp)/iu';

    // Deliberately short: this only asks the sender to think twice. Reports catch the rest.
    private const ABUSE = '/(^|[^آ-ی])(جنده|کونی|حرومزاده|حرامزاده|کثافت|بی ?شرف|می ?کشمت|عکس لخت|عکستو پخش|آبروتو می ?برم|kos ?kesh|jende)(?=$|[^آ-ی])/iu';

    /** @return list<string> of money, link, contact, abuse */
    public static function scan(string $text): array
    {
        $t = preg_replace('/ +/', ' ', self::normalize(str_replace("\u{200c}", ' ', $text)));
        $compact = preg_replace('/[\s\-._]/u', '', $t);
        $money = preg_match('/ir\d{24}/i', $compact) || preg_match(self::MONEY, $t);
        preg_match_all('/\d{16,}/', $compact, $runs);
        foreach ($runs[0] as $run) {
            for ($i = 0; $i + 16 <= strlen($run); $i++) {
                $money = $money || self::luhn(substr($run, $i, 16));
            }
        }

        return array_keys(array_filter([
            'money' => $money,
            'link' => preg_match(self::LINK, $t),
            'contact' => preg_match('/(\+98|0098|0)9\d{9}(?!\d)/', $compact) || preg_match(self::CONTACT, $t),
            'abuse' => preg_match(self::ABUSE, $t),
        ]));
    }

    private static function luhn(string $digits): bool
    {
        $sum = 0;
        foreach (array_reverse(str_split($digits)) as $i => $d) {
            $n = (int) $d * ($i % 2 ? 2 : 1);
            $sum += $n > 9 ? $n - 9 : $n;
        }

        return $sum % 10 === 0;
    }
}
