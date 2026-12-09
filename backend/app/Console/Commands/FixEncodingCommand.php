<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class FixEncodingCommand extends Command
{
    protected $signature = 'db:fix-encoding
        {--dry-run : Muestra qué se corregiría sin modificar nada}';

    protected $description = 'Corrige el doble encoding UTF-8 heredado de InsForge (mojibake)';

    /**
     * Tablas y columnas de texto a revisar.
     */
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
        'gastos' => ['nombre', 'descripcion', 'proveedor', 'categoria'],
        'liquidaciones_gastos' => ['vendedor'],
    ];

    /**
     * Detecta si un string tiene mojibake (UTF-8 double-encoded).
     */
    private function hasMojibake(string $value): bool
    {
        // Buscar caracteres típicos de double-encoding:
        // Ã, Â, â, ï¿½, Ã±, Ã©, Ã­, Ã³, Ãº, Ã¡, etc.
        return (bool) preg_match('/Ã[\x80-\xBF]/', $value)
            || (bool) preg_match('/Â[\x80-\xBF]/', $value)
            || (bool) preg_match('/â\x80[\x80-\xBF]/', $value);
    }

    /**
     * Revierte el doble encoding UTF-8.
     */
    private function fixEncoding(string $value): string
    {
        $fixed = iconv('UTF-8', 'ISO-8859-1', $value);

        if ($fixed === false) {
            return $value;
        }

        if (! mb_check_encoding($fixed, 'UTF-8')) {
            return $value;
        }

        return $fixed;
    }

    public function handle(): int
    {
        $dryRun = (bool) $this->option('dry-run');
        $totalFixed = 0;
        $totalChecked = 0;

        foreach (self::TABLES as $table => $columns) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            $existing = array_intersect($columns, Schema::getColumnListing($table));

            if (empty($existing)) {
                continue;
            }

            $selectCols = array_merge(['id'], $existing);
            $rows = DB::table($table)->select($selectCols)->get();

            $tableFixed = 0;
            $updates = [];

            foreach ($rows as $row) {
                $totalChecked++;
                $changed = false;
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
                        $changed = true;
                    }
                }

                if ($changed) {
                    $updates[$row->id] = $updateData;
                    $tableFixed++;
                }
            }

            if ($tableFixed > 0 && ! $dryRun) {
                foreach ($updates as $id => $data) {
                    DB::table($table)->where('id', $id)->update($data);
                }
            }

            if ($tableFixed > 0 || $errores = 0) {
                $this->line("  {$table}: {$tableFixed} registros corregidos de {$rows->count()} revisados");
                $totalFixed += $tableFixed;
            } else {
                $this->line("  {$table}: sin cambios");
            }
        }

        if ($dryRun) {
            $this->info('Dry-run completado: no se modificó nada.');
        } else {
            $this->info("Total registros corregidos: {$totalFixed}");
        }

        return self::SUCCESS;
    }
}
