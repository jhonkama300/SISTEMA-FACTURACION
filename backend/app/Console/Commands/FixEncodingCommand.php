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

    private function hasMojibake(string $value): bool
    {
        return str_contains($value, 'Ã')
            || str_contains($value, 'Â')
            || str_contains($value, 'â');
    }

    private function fixEncoding(string $value): string
    {
        $fixed = $value;

        // Decodificar hasta 5 niveles de encoding
        for ($i = 0; $i < 5; $i++) {
            $decoded = @iconv('UTF-8', 'Windows-1252', $fixed);

            if ($decoded === false || empty($decoded)) {
                break;
            }

            $fixed = $decoded;

            if (! $this->hasMojibake($fixed)) {
                break;
            }
        }

        return $fixed;
    }
}
