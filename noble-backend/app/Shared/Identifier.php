<?php

namespace App\Shared;

/** A phone number (E.164) or an email address: the two things a person can sign in with. */
final readonly class Identifier
{
    private function __construct(public string $kind, public string $value) {}

    public static function parse(string $input): ?self
    {
        $s = trim(Text::normalize($input));
        if (str_contains($s, '@')) {
            $s = mb_strtolower($s);

            return strlen($s) <= 190 && filter_var($s, FILTER_VALIDATE_EMAIL) ? new self('email', $s) : null;
        }
        $p = preg_replace('/[\s\-().]/', '', $s);
        $p = preg_replace('/^00/', '+', $p);
        if (preg_match('/^(?:0|98)?(9\d{9})$/', $p, $m)) {
            $p = '+98'.$m[1];
        }
        $ok = str_starts_with($p, '+98') ? preg_match('/^\+989\d{9}$/', $p) : preg_match('/^\+[1-9]\d{7,14}$/', $p);

        return $ok ? new self('phone', $p) : null;
    }

    public static function parseOrFail(string $input): self
    {
        return self::parse($input) ?? throw new ApiError(422, 'bad_identifier', 'شماره‌ی موبایل یا ایمیل درست نیست.');
    }

    /** Keyed, so a stolen database cannot be reversed by hashing every possible number. */
    public function hash(): string
    {
        return self::keyed("{$this->kind}:{$this->value}");
    }

    public static function keyed(string $data): string
    {
        return hash_hmac('sha256', $data, config('noble.hash_key') ?: throw new \RuntimeException('HASH_KEY is not set.'));
    }

    public function hint(): string
    {
        return $this->kind === 'phone' ? '…'.substr($this->value, -4) : mb_substr($this->value, 0, 2).'…'.strstr($this->value, '@');
    }
}
