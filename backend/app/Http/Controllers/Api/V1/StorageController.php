<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

class StorageController extends Controller
{
    private const BUCKETS = [
        'empresa-assets',
        'inventario-fotos',
        'usuarios-fotos',
        'comprobantes-pago',
    ];

    public function upload(Request $request, string $bucket): JsonResponse
    {
        abort_unless(in_array($bucket, self::BUCKETS, true), 404, 'Bucket no encontrado.');

        $request->validate([
            'file' => ['required', 'file', 'max:51200', 'mimes:jpg,jpeg,png,webp,pdf,mp4,webm,ogg,mov,m4v'],
        ]);

        $diskName = config('filesystems.uploads_disk', 'public');
        $disk = Storage::disk($diskName);

        $file = $request->file('file');
        $name = now()->format('YmdHis').'-'.Str::random(8).'.'.strtolower($file->getClientOriginalExtension() ?: $file->guessExtension());

        $key = $file->storeAs($bucket, $name, $diskName);

        $prefixo = in_array($bucket, ['empresa-assets', 'inventario-fotos', 'usuarios-fotos'], true)
            ? 'storage-public'
            : 'storage';

        return response()->json([
            'url' => url("/api/v1/{$prefixo}/{$key}"),
            'key' => $key,
            'bucket' => $bucket,
        ], 201);
    }

    public function show(string $bucket, string $path): StreamedResponse
    {
        abort_unless(in_array($bucket, self::BUCKETS, true), 404, 'Bucket no encontrado.');

        $key = $bucket.'/'.$path;
        $disk = Storage::disk(config('filesystems.uploads_disk', 'public'));

        abort_unless($disk->exists($key), 404, 'Archivo no encontrado.');

        return $disk->response($key);
    }

    public function destroy(string $bucket, string $path): JsonResponse
    {
        abort_unless(in_array($bucket, self::BUCKETS, true), 404, 'Bucket no encontrado.');

        $key = $bucket.'/'.$path;
        $disk = Storage::disk(config('filesystems.uploads_disk', 'public'));

        abort_unless($disk->exists($key), 404, 'Archivo no encontrado.');

        $disk->delete($key);

        return response()->json(['message' => 'Archivo eliminado.']);
    }

    /**
     * Servir archivos de buckets públicos sin autenticación (imágenes).
     */
    public function publicShow(string $bucket, string $path)
    {
        abort_unless(
            in_array($bucket, ['empresa-assets', 'inventario-fotos', 'usuarios-fotos'], true),
            404,
            'Bucket no público.'
        );

        $key = $bucket.'/'.$path;
        $disk = Storage::disk(config('filesystems.uploads_disk', 'public'));

        abort_unless($disk->exists($key), 404, 'Archivo no encontrado.');

        return $disk->response($key);
    }
}
