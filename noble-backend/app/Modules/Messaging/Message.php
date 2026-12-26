<?php

namespace App\Modules\Messaging;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

class Message extends Model
{
    public const UPDATED_AT = null;

    protected $guarded = [];

    protected $casts = ['body' => 'encrypted', 'flags' => 'array', 'read_at' => 'datetime', 'created_at' => 'datetime'];

    protected $attributes = ['flags' => '[]'];

    public function shown(string $viewer, bool $receipts): array
    {
        $mine = $this->sender_id === $viewer;

        return ['id' => $this->id, 'client_id' => $this->client_id, 'mine' => $mine, 'body' => $this->body, 'created_at' => $this->created_at,
            'image' => $this->file ? URL::temporarySignedRoute('media.message', now()->startOfHour()->addHours(2), ['message' => $this->id], absolute: false) : null,
            'flags' => $mine ? [] : $this->flags, 'read' => $mine && $receipts && $this->read_at !== null];
    }
}
