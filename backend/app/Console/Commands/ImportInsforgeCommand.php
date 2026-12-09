<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use PDO;

class ImportInsforgeCommand extends Command
{
    protected $signature = 'app:import-insforge
        {--dry-run : No escribe datos, solo cuenta y valida}
        {--only= : Lista separada por comas: roles,usuarios,catalogos,operaciones,consecutivos}
        {--truncate : Vacía las tablas destino antes de importar}';

    protected $description = 'Importa datos desde la base InsForge (PostgreSQL) al esquema Laravel/MySQL';

    private ?PDO $pg = null;

    private const GROUPS = [
        'roles' => ['roles'],
        'usuarios' => ['usuarios'],
        'catalogos' => ['categorias', 'proveedores', 'clientes', 'productos'],
        'operaciones' => [
            'ventas', 'venta_items', 'facturas', 'factura_items', 'factura_abonos',
            'entregas', 'devoluciones', 'devolucion_items',
            'compras', 'compra_items', 'gastos', 'gasto_pagos', 'gasto_comprobantes',
            'liquidaciones_gastos',
        ],
    ];

    private const JSON_COLUMNS = [
        'items_snapshot', 'productos_snapshot', 'historial_pagos_snapshot',
        'allowed_views', 'items', 'productos',
    ];

    private const TRUNCATE_ORDER = [
        'gasto_comprobantes', 'gasto_pagos', 'gastos',
        'compra_items', 'compras',
        'devolucion_items', 'devoluciones',
        'entregas',
        'factura_abonos', 'factura_items', 'facturas',
        'venta_items', 'ventas',
        'productos', 'clientes', 'proveedores', 'categorias',
        'usuarios', 'roles',
    ];

    public function handle(): int
    {
        try {
            $this->pg = $this->connect();
        } catch (\Throwable $e) {
            $this->error('No se pudo conectar a PostgreSQL: '.$e->getMessage());
            $this->line('Configura INSFORGE_PG_HOST, INSFORGE_PG_PORT, INSFORGE_PG_DATABASE, INSFORGE_PG_USERNAME y INSFORGE_PG_PASSWORD en .env');

            return self::FAILURE;
        }

        $this->info('Conexión a InsForge establecida: '.$this->dsn());

        $dryRun = (bool) $this->option('dry-run');
        $grupos = $this->selectedGroups();

        if ($this->option('truncate') && ! $dryRun) {
            $this->truncateTargets($grupos);
        }

        $resumen = [];

        foreach ($grupos as $grupo) {
            if ($grupo === 'consecutivos') {
                $resumen['consecutivos'] = $this->syncConsecutivos($dryRun);

                continue;
            }

            foreach (self::GROUPS[$grupo] as $tabla) {
                $resumen[$tabla] = $this->importTable($tabla, $dryRun);
            }
        }

        $this->table(
            ['tabla', 'origen', 'importados', 'omitidos', 'estado'],
            collect($resumen)->map(fn ($r, $t) => [$t, $r['origen'], $r['importados'], $r['omitidos'], $r['estado']])->all()
        );

        if ($dryRun) {
            $this->info('Dry-run completado: no se escribieron datos.');
        } else {
            $this->info('Importación completada.');
        }

        return self::SUCCESS;
    }

    private function connect(): PDO
    {
        $dsn = sprintf(
            'pgsql:host=%s;port=%s;dbname=%s',
            env('INSFORGE_PG_HOST', 'localhost'),
            env('INSFORGE_PG_PORT', '5432'),
            env('INSFORGE_PG_DATABASE', 'postgres')
        );

        $sslmode = env('INSFORGE_PG_SSLMODE');

        if ($sslmode) {
            $dsn .= ';sslmode='.$sslmode;
        }

        return new PDO($dsn, env('INSFORGE_PG_USERNAME', 'postgres'), env('INSFORGE_PG_PASSWORD', ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);
    }

    private function dsn(): string
    {
        return env('INSFORGE_PG_HOST', 'localhost').':'.env('INSFORGE_PG_PORT', '5432').'/'.env('INSFORGE_PG_DATABASE', 'postgres');
    }

    /**
     * @return list<string>
     */
    private function selectedGroups(): array
    {
        $disponibles = [...array_keys(self::GROUPS), 'consecutivos'];

        $solicitado = $this->option('only');

        if (! $solicitado) {
            return $disponibles;
        }

        $lista = array_values(array_filter(array_map('trim', explode(',', (string) $solicitado))));

        foreach ($lista as $grupo) {
            if (! in_array($grupo, $disponibles, true)) {
                $this->error("Grupo desconocido: {$grupo}. Disponibles: ".implode(', ', $disponibles));
                exit(self::FAILURE);
            }
        }

        return $lista;
    }

    /**
     * @param  list<string>  $grupos
     */
    private function truncateTargets(array $grupos): void
    {
        $tablas = [];

        foreach ($grupos as $grupo) {
            if ($grupo === 'consecutivos') {
                continue;
            }

            $tablas = array_merge($tablas, self::GROUPS[$grupo]);
        }

        foreach (array_intersect(self::TRUNCATE_ORDER, $tablas) as $tabla) {
            if (Schema::hasTable($tabla)) {
                DB::table($tabla)->delete();
                $this->line("  vaciado {$tabla}");
            }
        }
    }

    /**
     * @return array{origen: int, importados: int, omitidos: int, estado: string}
     */
    private function importTable(string $tabla, bool $dryRun): array
    {
        if (! Schema::hasTable($tabla)) {
            return ['origen' => 0, 'importados' => 0, 'omitidos' => 0, 'estado' => 'tabla destino inexistente'];
        }

        $columnas = Schema::getColumnListing($tabla);

        $filas = $this->pg->query("SELECT * FROM {$tabla}")->fetchAll();

        $importados = 0;
        $omitidos = 0;
        $buffer = [];

        foreach ($filas as $fila) {
            $mapeada = $this->mapRow($tabla, $fila, $columnas);

            if ($mapeada === null) {
                $omitidos++;

                continue;
            }

            $buffer[] = $mapeada;

            if (count($buffer) >= 200) {
                $importados += $this->flush($tabla, $buffer, $dryRun);
                $buffer = [];
            }
        }

        $importados += $this->flush($tabla, $buffer, $dryRun);

        return [
            'origen' => count($filas),
            'importados' => $importados,
            'omitidos' => $omitidos,
            'estado' => $dryRun ? 'dry-run' : 'ok',
        ];
    }

    /**
     * @param  array<string, mixed>  $fila
     * @param  list<string>  $columnas
     * @return array<string, mixed>|null
     */
    private function mapRow(string $tabla, array $fila, array $columnas): ?array
    {
        if (empty($fila['id'])) {
            return null;
        }

        $resultado = [];

        foreach ($fila as $clave => $valor) {
            if (! in_array($clave, $columnas, true)) {
                continue;
            }

            if ($valor !== null && in_array($clave, self::JSON_COLUMNS, true)) {
                $decodificado = is_string($valor) ? json_decode($valor, true) : $valor;
                $valor = json_encode($decodificado === null ? [] : $decodificado, JSON_UNESCAPED_UNICODE);
            }

            $resultado[$clave] = $valor === '' ? null : $valor;
        }

        if ($tabla === 'usuarios' && in_array('password', $columnas, true) && ! array_key_exists('password', $resultado)) {
            $resultado['password'] = null;
        }

        return $resultado;
    }

    /**
     * @param  list<array<string, mixed>>  $buffer
     */
    private function flush(string $tabla, array $buffer, bool $dryRun): int
    {
        if ($buffer === []) {
            return 0;
        }

        if ($dryRun) {
            return count($buffer);
        }

        DB::transaction(function () use ($tabla, $buffer): void {
            foreach ($buffer as $fila) {
                DB::table($tabla)->insert($fila);
            }
        });

        return count($buffer);
    }

    /**
     * @return array{origen: int, importados: int, omitidos: int, estado: string}
     */
    private function syncConsecutivos(bool $dryRun): array
    {
        $max = $this->pg->query('SELECT no_factura FROM ventas ORDER BY fecha DESC LIMIT 1')->fetchColumn();

        $ultimo = 989085;

        if (is_string($max) && preg_match('/(\d+)$/', $max, $m)) {
            $ultimo = (int) $m[1];
        }

        if (! $dryRun) {
            DB::table('consecutivos')->where('nombre', 'facturas')->update([
                'ultimo_valor' => $ultimo,
                'updated_at' => Carbon::now(),
            ]);
        }

        return ['origen' => 1, 'importados' => 1, 'omitidos' => 0, 'estado' => 'facturas='.$ultimo];
    }
}
