<?php

namespace App\Shared;

use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/** Every picture is decoded and drawn again, which drops EXIF, GPS and anything hidden in the file. */
class Images
{
    private const MAX_PIXELS = 40_000_000;

    public static function decode(UploadedFile $file, int $minSide = 200): \GdImage
    {
        $bad = new ApiError(422, 'bad_image', 'این فایل عکس قابل‌استفاده‌ای نیست. عکس JPG، PNG یا WebP بفرست.');
        $info = @getimagesize($file->getRealPath());
        // Size is read from the header first: a tiny file can claim to be enormous and exhaust memory.
        if (! $info || ! in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true) || $info[0] * $info[1] > self::MAX_PIXELS || min($info[0], $info[1]) < $minSide) {
            throw $bad;
        }
        $image = @imagecreatefromstring(file_get_contents($file->getRealPath())) ?: throw $bad;
        $turn = $info[2] === IMAGETYPE_JPEG ? [3 => 180, 6 => 270, 8 => 90][@exif_read_data($file->getRealPath())['Orientation'] ?? 1] ?? 0 : 0;

        return $turn ? imagerotate($image, $turn, 0) : $image;
    }

    /** Scales down to fit, on a dark background where the source was transparent. */
    public static function jpeg(\GdImage $src, int $maxSide, int $quality = 84): string
    {
        [$w, $h] = [imagesx($src), imagesy($src)];
        $k = min(1, $maxSide / max($w, $h));
        $out = imagecreatetruecolor(max(1, (int) round($w * $k)), max(1, (int) round($h * $k)));
        imagefill($out, 0, 0, imagecolorallocate($out, 14, 13, 11));
        imagecopyresampled($out, $src, 0, 0, 0, 0, imagesx($out), imagesy($out), $w, $h);

        return self::encode($out, $quality);
    }

    /** Shrunk to a few pixels and enlarged again: the detail is gone, not covered. */
    public static function blurred(\GdImage $src): string
    {
        [$w, $h] = [imagesx($src), imagesy($src)];
        $tiny = imagecreatetruecolor(12, max(1, (int) round(12 * $h / $w)));
        imagecopyresampled($tiny, $src, 0, 0, 0, 0, imagesx($tiny), imagesy($tiny), $w, $h);
        $out = imagecreatetruecolor(480, (int) round(480 * $h / $w));
        imagecopyresampled($out, $tiny, 0, 0, 0, 0, imagesx($out), imagesy($out), imagesx($tiny), imagesy($tiny));
        for ($i = 0; $i < 12; $i++) {
            imagefilter($out, IMG_FILTER_GAUSSIAN_BLUR);
        }

        return self::encode($out, 70);
    }

    public static function disk(): Filesystem
    {
        return Storage::disk(config('noble.media_disk'));
    }

    private static function encode(\GdImage $image, int $quality): string
    {
        ob_start();
        imagejpeg($image, null, $quality);

        return ob_get_clean();
    }
}
