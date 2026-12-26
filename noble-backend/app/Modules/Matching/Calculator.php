<?php

namespace App\Modules\Matching;

use App\Modules\Discovery\Visible;

/**
 * How well two people fit, from what they themselves said. Symmetric and pure: no database, no randomness.
 * A part is null when either side has given nothing to judge it by; it is then left out and the other weights are rescaled,
 * so an empty profile is neither punished nor flattered.
 */
class Calculator
{
    private const MIN_COMMON_ANSWERS = 4;

    /**
     * @param  array  $a  intent, interests[], answers{id: 1..5}, lat, lng, smoking, children, education, age, age_min, age_max
     * @return array{score: int, parts: array<string, ?int>, shared: list<string>}
     */
    public function score(array $a, array $b): array
    {
        $shared = array_values(array_intersect($a['interests'], $b['interests']));
        $parts = [
            'goals' => Visible::GOALS[$a['intent']][$b['intent']] ?? 0,
            'interests' => $a['interests'] && $b['interests'] ? min(100, 100 * count($shared) / max(3, min(count($a['interests']), count($b['interests'])))) : null,
            'values' => $this->values($a['answers'], $b['answers']),
            'distance' => 100 * exp(-max(0, self::km($a, $b) - 20) / 300),
            'lifestyle' => $this->lifestyle($a, $b),
            'age' => ($this->age($a, $b) + $this->age($b, $a)) / 2,
        ];
        $total = $weights = 0;
        foreach (config('noble.weights') as $name => $weight) {
            if ($parts[$name] !== null) {
                $total += $weight * $parts[$name];
                $weights += $weight;
            }
        }

        return ['score' => (int) round($total / $weights), 'parts' => array_map(fn ($p) => $p === null ? null : (int) round($p), $parts), 'shared' => $shared];
    }

    private function values(array $a, array $b): ?float
    {
        $common = array_intersect_key($a, $b);
        if (count($common) < self::MIN_COMMON_ANSWERS) {
            return null;
        }

        return 100 - 25 * array_sum(array_map(fn ($q) => abs($a[$q] - $b[$q]), array_keys($common))) / count($common);
    }

    private function lifestyle(array $a, array $b): ?float
    {
        $points = [];
        if ($a['smoking'] && $b['smoking']) {
            $level = ['never' => 0, 'quitting' => 1, 'sometimes' => 1, 'regular' => 2];
            $points[] = 100 - 50 * abs($level[$a['smoking']] - $level[$b['smoking']]);
        }
        if ($a['children'] && $b['children']) {
            $pair = [$a['children'], $b['children']];
            sort($pair);
            $points[] = $pair[0] === $pair[1] ? 100 : ($pair === ['dontwant', 'want'] ? 0 : ($pair === ['dontwant', 'have'] ? 25 : 65));
        }
        if ($a['education'] && $b['education']) {
            $level = ['school' => 0, 'associate' => 1, 'bachelor' => 2, 'seminary' => 2, 'master' => 3, 'doctorate' => 4];
            $points[] = 100 - 20 * abs($level[$a['education']] - $level[$b['education']]);
        }

        return $points ? array_sum($points) / count($points) : null;
    }

    /** Full marks in the middle of the wanted range, half at its edge, nothing outside it. */
    private function age(array $wanting, array $other): float
    {
        $half = max(1, ($wanting['age_max'] - $wanting['age_min']) / 2);
        $off = abs($other['age'] - ($wanting['age_min'] + $wanting['age_max']) / 2);

        return $off > $half ? 0 : 100 - 50 * $off / $half;
    }

    private static function km(array $a, array $b): float
    {
        $h = sin(deg2rad($b['lat'] - $a['lat']) / 2) ** 2 + cos(deg2rad($a['lat'])) * cos(deg2rad($b['lat'])) * sin(deg2rad($b['lng'] - $a['lng']) / 2) ** 2;

        return 12742 * asin(min(1, sqrt($h)));
    }
}
