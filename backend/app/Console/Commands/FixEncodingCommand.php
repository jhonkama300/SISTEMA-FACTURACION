<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class FixEncodingCommand extends Command
{
    protected $signature = 'db:fix-encoding
        {--dry-run : Muestra qué se corregiría sin modificar nada}';

    protected $description = 'Corrige el triple encoding UTF-8 heredado de InsForge (mojibake)';

    private const TABLES = [
        'productos' => ['nombre', 'descripcion', 'categoria', 'proveedor'],
        'clientes' => ['nombre', 'negocio', 'direccion', 'poblacion', 'vendedor'],
        'proveedores' => ['nombre', 'empresa', 'direccion', 'contacto', 'categoria'],
        'categorias' => ['nombre', 'descripcion'],
        'usuarios' => ['nombre'],
        'roles' => ['name', 'description'],
        'configuracion' => ['nombre', 'direccion', 'descripcion'],
        'notificaciones' => ['titulo', 'mensaje'],
        'entregas' => ['cliente_nombre', 'cliente_poblacion', 'cliente_direccion', 'distribuidor_nombre'],
        'facturas' => ['nombre_cliente', 'razon_social', 'poblacion', 'vendedor'],
        'ventas' => ['cliente_nombre', 'vendedor'],
        'devoluciones' => ['cliente_nombre', 'vendedor', 'motivo'],
        'compras' => ['proveedor_nombre', 'proveedor_empresa'],
        'gastos' => ['nombre', 'proveedor', 'categoria'],
        'liquidaciones_gastos' => ['vendedor'],
    ];

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $totalFixed = 0;

        foreach (self::TABLES as $table => $columns) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $existing = array_intersect($columns, Schema::getColumnListing($table));

            if (empty($existing)) {
                continue;
            }

            $rows = DB::table($table)->select(array_merge(['id'], $existing))->get();

            if ($rows->isEmpty()) {
                continue;
            }

            $updates = [];

            foreach ($rows as $row) {
                $updateData = [];

                foreach ($existing as $column) {
                    $value = $row->{$column};

                    if (empty($value) || ! is_string($value)) {
                        continue;
                    }

                    if (! $this->hasMojibake($value)) {
                        continue;
                    }

                    $fixed = $this->fixEncoding($value);

                    if ($fixed !== $value) {
                        $updateData[$column] = $fixed;
                    }
                }

                if (! empty($updateData)) {
                    $updates[$row->id] = $updateData;
                }
            }

            if (empty($updates)) {
                $this->line("  {$table}: sin cambios");

                continue;
            }

            $this->line("  {$table}: ".count($updates).' registros con mojibake');

            if (! $dryRun) {
                foreach ($updates as $id => $data) {
                    DB::table($table)->where('id', $id)->update($data);
                }
            }

            $totalFixed += count($updates);
        }

        if ($dryRun) {
            $this->info("Dry-run: {$totalFixed} registros con mojibake detectados.");
        } else {
            $this->info("Total registros corregidos: {$totalFixed}");
        }

        return self::SUCCESS;
    }

    /**
     * Detecta mojibake: cualquier carácter no-ASCII que no sea español
     * válido ni símbolos legítimos comunes.
     */
    private function hasMojibake(string $value): bool
    {
        if (! preg_match('/[^\x00-\x7F]/', $value)) {
            return false;
        }

        $cleaned = preg_replace(
            '/[áéíóúñüÁÉÍÓÚÑÜ¡¿°·±ªº½¼¾×÷–—«»“”‘’…€®©™]/u',
            '',
            $value
        );

        return (bool) preg_match('/[^\x00-\x7F]/', $cleaned);
    }

    /**
     * Decodifica iterativamente hasta eliminar todos los niveles de encoding.
     * Intenta CP1252 (Ã± -> ñ) y luego CP437 (├▒ -> ñ).
     */
    private function fixEncoding(string $value): string
    {
        $fixed = $value;

        for ($i = 0; $i < 8; $i++) {
            if (! $this->hasMojibake($fixed)) {
                break;
            }

            $next = $this->decodeOnce($fixed);

            if ($next === null || $next === $fixed) {
                break;
            }

            $fixed = $next;
        }

        return $fixed;
    }

    private function decodeOnce(string $value): ?string
    {
        // Capa 1: CP1252 (típico "Ã±" -> "ñ")
        $decoded = @iconv('UTF-8', 'Windows-1252', $value);

        if ($decoded !== false && $decoded !== '' && mb_check_encoding($decoded, 'UTF-8')) {
            return $decoded;
        }

        // Capa 2: CP437 (caracteres box-drawing "├▒" -> "ñ")
        $decoded = @iconv('UTF-8', 'CP437', $value);

        if ($decoded !== false && $decoded !== '' && mb_check_encoding($decoded, 'UTF-8')) {
            return $decoded;
        }

        return null;
    }
}
