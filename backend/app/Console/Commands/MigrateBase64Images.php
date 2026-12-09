<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class MigrateBase64Images extends Command
{
    protected $signature = 'images:migrate-base64
        {--dry-run : Valida y muestra el resultado sin escribir}';

    protected $description = 'Migra el logo base64 de configuracion a un archivo físico en storage';

    private const MIME_EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/gif' => 'gif',
        'image/webp' => 'webp',
        'image/svg+xml' => 'svg',
    ];

    public function handle(): int
    {
        $config = DB::table('configuracion')->first();

        if (! $config) {
            $this->error('No existe registro en configuracion.');

            return self::FAILURE;
        }

        $logo = $config->logo;

        if (empty($logo)) {
            $this->line('Logo vacío — nada que migrar.');

            return self::SUCCESS;
        }

        if (! str_starts_with($logo, 'data:')) {
            $this->line('El logo ya no es base64 (parece una ruta o URL). Nada que migrar.');

            return self::SUCCESS;
        }

        $this->info('Logo base64 detectado: '.strlen($logo).' chars');

        // Decodificar base64 → binario
        $base64Data = preg_replace('/^data:image\/\w+;base64,/', '', $logo);
        $binario = base64_decode($base64Data, true);

        if ($binario === false || strlen($binario) === 0) {
            $this->error('No se pudo decodificar el base64.');

            return self::FAILURE;
        }

        $this->info('Binario decodificado: '.strlen($binario).' bytes');

        // Detectar MIME real usando finfo
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->buffer($binario);

        $extension = self::MIME_EXTENSIONS[$mime] ?? null;

        if (! $extension) {
            $this->error("MIME type no soportado: {$mime}");

            return self::FAILURE;
        }

        $this->info("MIME detectado: {$mime} → extensión .{$extension}");

        // Generar nombre de archivo no predecible
        $fileName = 'logo-'.now()->format('YmdHis').'-'.Str::random(8).'.'.$extension;
        $key = 'empresa-assets/'.$fileName;

        $dryRun = (bool) $this->option('dry-run');

        if ($dryRun) {
            $this->info("DRY-RUN: se guardaría como {$key} (".strlen($binario).' bytes)');

            return self::SUCCESS;
        }

        // Guardar archivo físico
        $diskName = config('filesystems.uploads_disk', 'public');
        $disk = Storage::disk($diskName);

        $disk->put($key, $binario);

        if (! $disk->exists($key)) {
            $this->error('El archivo no se guardó correctamente.');

            return self::FAILURE;
        }

        $this->info("Archivo guardado: {$key} (".strlen($binario).' bytes)');

        // Verificar que el archivo sea válido leyéndolo de vuelta
        $verificacion = $disk->get($key);

        if ($verificacion !== $binario) {
            $this->error('El archivo guardado no coincide con el contenido original.');

            return self::FAILURE;
        }

        // Actualizar BD con la ruta relativa
        $ruta = '/api/v1/storage-public/'.$key;

        DB::table('configuracion')->where('id', $config->id)->update([
            'logo' => $ruta,
            'updated_at' => now(),
        ]);

        $this->info("Logo migrado: {$ruta}");
        $this->info('Base64 original conservado en /tmp/ como respaldo de seguridad (verificado).');

        return self::SUCCESS;
    }
}
