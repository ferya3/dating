<?php

namespace App\Shared;

class CatalogController
{
    public function __invoke()
    {
        $options = fn (array $list) => collect($list)->map(fn ($label, $id) => ['id' => $id, 'label' => $label])->values();
        $catalog = collect(config('catalog'));

        return response()->json([
            ...$catalog->except('cities', 'questions', 'poses')->map($options),
            'cities' => collect($catalog['cities'])->map(fn ($c, $id) => ['id' => $id, 'label' => $c[0], 'province' => $c[3]])->values(),
            'questions' => collect($catalog['questions'])->map(fn ($q, $id) => ['id' => $id, 'dimension' => $q[0], 'body' => $q[1]])->values(),
            'weights' => config('noble.weights'),
            'realtime' => ['key' => config('broadcasting.connections.reverb.key')],
        ])->header('Cache-Control', 'public, max-age=3600');
    }
}
