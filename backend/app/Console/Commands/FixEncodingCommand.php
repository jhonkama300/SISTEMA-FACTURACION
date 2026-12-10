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
        'factura_items' => ['nombre'],
        'venta_items' => ['nombre'],
        'entrega_items' => ['nombre'],
        'devolucion_items' => ['nombre', 'motivo'],
        'compra_items' => ['nombre'],
        'gasto_pagos' => ['metodo_pago'],
        'gasto_comprobantes' => ['nombre_archivo'],
    ];

    /**
     * Columnas JSON (snapshots) cuyo contenido tambien puede tener mojibake.
     */
    private const JSON_COLUMNS = [
        'facturas' => ['productos_snapshot'],
        'entregas' => ['productos_snapshot'],
        'devoluciones' => ['productos_snapshot'],
        'ventas' => ['items_snapshot'],
        'compras' => ['items_snapshot'],
        'gastos' => ['historial_pagos_snapshot'],
        'configuracion' => ['factura_config'],
    ];

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $totalFixed = 0;

        // Columnas JSON (snapshots)
        foreach (self::JSON_COLUMNS as $table => $columns) {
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
                foreach ($existing as $column) {
                    $value = $row->{$column};

                    if (empty($value) || ! is_string($value)) {
                        continue;
                    }

                    if (! $this->hasMojibake($value)) {
                        continue;
                    }

                    $decodificado = json_decode($value, true);

                    if (! is_array($decodificado)) {
                        continue;
                    }

                    $fijo = $this->fixArray($decodificado);
                    $json = json_encode($fijo, JSON_UNESCAPED_UNICODE);

                    if ($json !== null && $json !== $value) {
                        $updates[$row->id][$column] = $json;
                    }
                }
            }

            if (empty($updates)) {
                $this->line("  {$table} (snapshot): sin cambios");

                continue;
            }

            $this->line("  {$table} (snapshot): ".count($updates).' registros con mojibake');

            if (! $dryRun) {
                foreach ($updates as $id => $data) {
                    DB::table($table)->where('id', $id)->update($data);
                }
            }

            $totalFixed += count($updates);
        }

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
        // URL-encoding de bytes UTF-8 (ej: est%C3%A1)
        if (preg_match('/%C[23]/i', $value)) {
            return true;
        }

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
     * Aplica fixEncoding recursivamente a strings dentro de arrays/JSON.
     */
    private function fixArray(array $datos): array
    {
        $resultado = [];

        foreach ($datos as $clave => $valor) {
            if (is_array($valor)) {
                $resultado[$clave] = $this->fixArray($valor);

                continue;
            }

            if (is_string($valor) && $this->hasMojibake($valor)) {
                $resultado[$clave] = $this->fixEncoding($valor);

                continue;
            }

            $resultado[$clave] = $valor;
        }

        return $resultado;
    }

    /**
     * Decodifica iterativamente hasta eliminar todos los niveles de encoding.
     * Intenta CP1252 (Ã± -> ñ) y luego CP437 (├▒ -> ñ).
     */
    private function fixEncoding(string $value): string
    {
        $fixed = $value;

        // Texto con URL-encoding de bytes UTF-8 (ej: "est%C3%A1" -> "está")
        if (preg_match('/%C[23]/i', $fixed)) {
            $decodificado = urldecode($fixed);

            if ($decodificado !== $fixed && mb_check_encoding($decodificado, 'UTF-8')) {
                $fixed = $decodificado;
            }
        }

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
