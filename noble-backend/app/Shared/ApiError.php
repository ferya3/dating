<?php

namespace App\Shared;

use Exception;
use Illuminate\Http\JsonResponse;

/** An error the person can read. `code` is for clients, `message` is shown as it is. */
class ApiError extends Exception
{
    public function __construct(public int $status, public string $errorCode, string $message, public array $extra = [])
    {
        parent::__construct($message);
    }

    public static function notFound(): self
    {
        return new self(404, 'not_found', 'پیدا نشد.');
    }

    public function render(): JsonResponse
    {
        return response()->json(['code' => $this->errorCode, 'message' => $this->getMessage(), ...$this->extra], $this->status);
    }

    public function report(): bool
    {
        return true; // expected: do not log
    }
}
