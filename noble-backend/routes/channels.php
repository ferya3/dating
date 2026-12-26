<?php

use App\Modules\Users\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('user.{id}', fn (User $user, string $id) => $user->id === $id);
