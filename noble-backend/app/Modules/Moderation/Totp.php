<?php

namespace App\Modules\Moderation;

/** RFC 6238: SHA-1, six digits, thirty seconds, which every authenticator app understands. */
class Totp
{
    private const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

    public static function secret(): string
    {
        return implode('', array_map(fn () => self::ALPHABET[random_int(0, 31)], range(1, 32)));
    }

    public static function code(string $secret, int $step): string
    {
        $bits = implode('', array_map(fn ($c) => str_pad(decbin(strpos(self::ALPHABET, $c)), 5, '0', STR_PAD_LEFT), str_split($secret)));
        $key = implode('', array_map(fn ($b) => chr(bindec($b)), array_filter(str_split($bits, 8), fn ($b) => strlen($b) === 8)));
        $hash = hash_hmac('sha1', pack('J', $step), $key, true);
        $offset = ord($hash[19]) & 15;

        return str_pad((string) ((unpack('N', substr($hash, $offset, 4))[1] & 0x7FFFFFFF) % 1_000_000), 6, '0', STR_PAD_LEFT);
    }

    /** @return ?int the step that matched; store it, and refuse any step up to it */
    public static function check(string $secret, string $code, int $lastStep): ?int
    {
        $now = intdiv(time(), 30);
        foreach ([$now - 1, $now, $now + 1] as $step) {
            if ($step > $lastStep && hash_equals(self::code($secret, $step), $code)) {
                return $step;
            }
        }

        return null;
    }
}
