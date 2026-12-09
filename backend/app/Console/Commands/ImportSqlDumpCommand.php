<?php

namespace App\Console\Commands;

use App\Models\Role;
use App\Models\Usuario;
use App\Support\ViewPermissions;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

class ImportSqlDumpCommand extends Command
{
    protected $signature = 'app:import-sql-dump
        {archivo : Ruta al dump .sql generado por pg_dump}
        {--dry-run : Valida y cuenta sin escribir}';

    protected $description = 'Importa datos de un dump SQL de InsForge (pg_dump) al esquema Laravel/MySQL';

    /**
     * Orden de importación respetando FKs.
     *
     * @var list<string>
     */
    private const ORDER = [
        'roles',
        'usuarios',
        'categorias',
        'proveedores',
        'clientes',
        'productos',
        'ventas',
        'facturas',
        'entregas',
        'devoluciones',
        'compras',
        'gastos',
        'liquidaciones_gastos',
        'notificaciones',
        'configuracion',
        'licencia_servidor',
    ];

    /**
     * Renombres de columnas del dump → esquema Laravel.
     *
     * @var array<string, array<string, string>>
     */
    private const COLUMN_RENAMES = [
        'ventas' => ['items' => 'items_snapshot'],
        'compras' => ['items' => 'items_snapshot'],
        'facturas' => ['productos' => 'productos_snapshot'],
        'entregas' => ['productos' => 'productos_snapshot'],
        'devoluciones' => ['productos' => 'productos_snapshot'],
        'gastos' => ['historial_pagos' => 'historial_pagos_snapshot', 'comprobantes_pago' => '__skip__'],
        'usuarios' => ['auth_user_id' => 'legacy_auth_user_id'],
    ];

    private const JSON_COLUMNS = [
        'items_snapshot', 'productos_snapshot', 'historial_pagos_snapshot', 'factura_config', 'allowed_views',
    ];

    /**
     * Tablas que vaciamos antes de importar (orden FK-safe).
     *
     * @var list<string>
     */
    private const TRUNCATE = [
        'gasto_comprobantes', 'gasto_pagos', 'gastos',
        'compra_items', 'compras',
        'devolucion_items', 'devoluciones',
        'entrega_items', 'entregas',
        'factura_abonos', 'factura_items', 'facturas',
        'venta_items', 'ventas',
        'productos', 'clientes', 'proveedores', 'categorias',
        'notificaciones', 'liquidaciones_gastos',
        'configuracion', 'licencia_servidor',
    ];

    /**
     * @var array<string, array<string, string>>
     */
    private array $tiposCache = [];

    /**
     * @var array<string, array<string, int|null>>
     */
    private array $longitudesCache = [];

    public function handle(): int
    {
        $ruta = $this->argument('archivo');

        if (! is_file($ruta)) {
            $this->error("No existe el archivo: {$ruta}");

            return self::FAILURE;
        }

        $this->info("Parseando dump: {$ruta}");
        $dump = $this->parseDump($ruta);

        if (empty($dump)) {
            $this->error('El dump no contiene bloques COPY con datos.');

            return self::FAILURE;
        }

        $dryRun = (bool) $this->option('dry-run');

        $this->table(
            ['tabla', 'filas'],
            collect($dump)->map(fn ($filas, $tabla) => [$tabla, count($filas)])->values()->all()
        );

        if ($dryRun) {
            $this->info('Dry-run completado: no se escribieron datos.');

            return self::SUCCESS;
        }

        $this->vaciadoPrevio();
        $this->importarDump($dump);
        $this->reconstruirRoles();
        $this->sincronizarConsecutivos();

        $this->info('Importación completada.');

        return self::SUCCESS;
    }

    /**
     * @return array<string, list<array<string, string|null>>>
     */
    private function parseDump(string $ruta): array
    {
        $lineas = file($ruta, FILE_IGNORE_NEW_LINES);
        $dump = [];
        $actual = null;
        $columnas = [];

        foreach ($lineas as $linea) {
            if ($actual !== null) {
                if ($linea === '\.') {
                    $dump[$actual] ??= [];
                    $dump[$actual] = array_merge($dump[$actual], $buffer ?? []);
                    $actual = null;

                    continue;
                }

                $buffer[] = $this->parseCopyLine($linea, $columnas);

                continue;
            }

            if (preg_match('/^COPY public\.(\w+)\s*\(([^)]*)\)\s+FROM stdin;/', $linea, $m)) {
                $actual = $m[1];
                $columnas = array_map(
                    fn ($c) => trim(str_replace('"', '', $c)),
                    explode(',', $m[2])
                );
                $buffer = [];
            }
        }

        return $dump;
    }

    /**
     * @param  list<string>  $columnas
     * @return array<string, string|null>
     */
    private function parseCopyLine(string $linea, array $columnas): array
    {
        $campos = [];
        $campo = '';
        $len = strlen($linea);

        for ($i = 0; $i < $len; $i++) {
            $car = $linea[$i];

            if ($car === "\t") {
                $campos[] = $campo;
                $campo = '';

                continue;
            }

            if ($car === '\\' && $i + 1 < $len) {
                $sig = $linea[++$i];

                $campo .= match ($sig) {
                    'n' => "\n",
                    'r' => "\r",
                    't' => "\t",
                    'b' => "\x08",
                    'f' => "\x0C",
                    'v' => "\x0B",
                    '\\' => '\\',
                    default => $car.$sig,
                };

                continue;
            }

            $campo .= $car;
        }

        $campos[] = $campo;

        $fila = [];

        foreach ($columnas as $indice => $columna) {
            $valor = $campos[$indice] ?? null;
            $fila[$columna] = ($valor === '\N' || $valor === null || $valor === '') ? null : $valor;
        }

        return $fila;
    }

    /**
     * Para filas huérfanas: anula las FKs anulables que apuntan a otra tabla.
     *
     * @param  array<string, mixed>  $fila
     * @return array<string, mixed>
     */
    private function anularReferencias(string $tabla, array $fila): array
    {
        $reintento = $fila;

        foreach (array_keys($fila) as $columna) {
            if (in_array($columna, ['id', 'created_by', 'updated_by', 'vendedor_id', 'usuario_id', 'creada_por', 'aprobada_por', 'anulada_por'], true)) {
                continue;
            }

            if (str_ends_with($columna, '_id') && in_array($columna, Schema::getColumnListing($tabla), true)) {
                $reintento[$columna] = null;
            }
        }

        return $reintento;
    }

    private function vaciadoPrevio(): void
    {
        foreach (self::TRUNCATE as $tabla) {
            if (Schema::hasTable($tabla)) {
                $n = DB::table($tabla)->count();
                DB::table($tabla)->delete();

                if ($n > 0) {
                    $this->line("  vaciado {$tabla} ({$n} filas)");
                }
            }
        }
    }

    /**
     * @param  array<string, list<array<string, string|null>>>  $dump
     */
    private function importarDump(array $dump): void
    {
        foreach (self::ORDER as $tabla) {
            $filas = $dump[$tabla] ?? [];

            if ($filas === []) {
                $this->line("  {$tabla}: sin datos");

                continue;
            }

            $columnasDestino = Schema::getColumnListing($tabla);
            $insertadas = 0;
            $errores = 0;

            $mapeadas = [];

            foreach ($filas as $fila) {
                $mapeada = $this->mapRow($tabla, $fila, $columnasDestino);

                if ($mapeada === null) {
                    $errores++;

                    continue;
                }

                $mapeadas[] = $mapeada;

                if (count($mapeadas) >= 500) {
                    [$ok, $err] = $this->flush($tabla, $mapeadas);
                    $insertadas += $ok;
                    $errores += $err;
                    $mapeadas = [];
                }
            }

            [$ok, $err] = $this->flush($tabla, $mapeadas);
            $insertadas += $ok;
            $errores += $err;

            $this->line("  {$tabla}: insertadas {$insertadas}, errores {$errores}");
        }
    }

    /**
     * Inserta en lote (rápido). Si el lote falla, reintenta fila por fila
     * aplicando la anulación de referencias para filas huérfanas.
     *
     * @param  list<array<string, mixed>>  $lote
     * @return array{0: int, 1: int}
     */
    private function flush(string $tabla, array $lote): array
    {
        if ($lote === []) {
            return [0, 0];
        }

        try {
            DB::table($tabla)->insert($lote);

            return [count($lote), 0];
        } catch (\Throwable) {
            $ok = 0;
            $err = 0;

            foreach ($lote as $fila) {
                try {
                    DB::table($tabla)->insert($fila);
                    $ok++;
                } catch (\Throwable $e) {
                    if ((int) ($e->getCode() ?? 0) === 23000
                        && str_contains($e->getMessage(), '1452')) {
                        try {
                            DB::table($tabla)->insert($this->anularReferencias($tabla, $fila));
                            $ok++;

                            continue;
                        } catch (\Throwable) {
                            // cae al conteo de errores
                        }
                    }

                    $err++;

                    if ($err <= 3) {
                        $this->warn("    error {$tabla}: ".mb_substr($e->getMessage(), 0, 140));
                    }
                }
            }

            return [$ok, $err];
        }
    }

    /**
     * @param  array<string, string|null>  $fila
     * @param  list<string>  $columnasDestino
     * @return array<string, mixed>|null
     */
    private function mapRow(string $tabla, array $fila, array $columnasDestino): ?array
    {
        $renombres = self::COLUMN_RENAMES[$tabla] ?? [];

        $resultado = [];

        foreach ($fila as $clave => $valor) {
            $destino = $renombres[$clave] ?? $clave;

            if ($destino === '__skip__' || ! in_array($destino, $columnasDestino, true)) {
                continue;
            }

            if ($valor !== null && in_array($destino, self::JSON_COLUMNS, true)) {
                $decodificado = is_string($valor) ? json_decode($valor, true) : $valor;
                $valor = json_encode($decodificado === null ? [] : $decodificado, JSON_UNESCAPED_UNICODE);
            }

            $resultado[$destino] = $this->normalizar($tabla, $destino, $valor);
        }

        if ($tabla === 'usuarios' && array_key_exists('password', $columnasDestino) && ! isset($resultado['password'])) {
            $resultado['password'] = null;
        }

        if ($tabla === 'configuracion' && ! isset($resultado['created_at'])) {
            $resultado['created_at'] = $resultado['updated_at'] ?? now();
            $resultado['singleton'] = 1;
        }

        if ($tabla === 'usuarios' && ! isset($resultado['email_verified_at'])) {
            $resultado['email_verified_at'] = now();
        }

        if ($tabla === 'licencia_servidor') {
            $tipos = $this->tipos($tabla);

            foreach ($columnasDestino as $columna) {
                $tipo = $tipos[$columna] ?? 'string';

                if ($columna === 'id' || str_contains($columna, '_at') || str_ends_with($columna, '_by')
                    || in_array($tipo, ['date', 'datetime', 'timestamp', 'tinyint', 'integer', 'bigint', 'boolean'], true)) {
                    continue;
                }

                if (! isset($resultado[$columna])) {
                    $resultado[$columna] = '';
                }
            }
        }

        return $resultado;
    }

    private function normalizar(string $tabla, string $columna, mixed $valor): mixed
    {
        if ($valor === null || $valor === '') {
            return null;
        }

        $tipo = $this->tipos($tabla)[$columna] ?? 'string';

        if (in_array($tipo, ['boolean', 'bool', 'tinyint'], true)
            && in_array(strtolower((string) $valor), ['t', 'f', 'true', 'false', 'y', 'n'], true)) {
            return in_array(strtolower((string) $valor), ['t', 'true', 'y'], true) ? 1 : 0;
        }

        if (in_array($tipo, ['boolean', 'bool'], true)) {
            return in_array(strtolower((string) $valor), ['1', 't', 'true', 'y', 'yes'], true) ? 1 : 0;
        }

        if (in_array($tipo, ['date', 'datetime', 'timestamp', 'dateimmutable', 'datetimeimmutable'], true)) {
            try {
                return Carbon::parse((string) $valor)->setTimezone('UTC')->format('Y-m-d H:i:s');
            } catch (\Throwable) {
                return null;
            }
        }

        if (in_array($tipo, ['integer', 'bigint', 'smallint', 'tinyint', 'unsignedInteger', 'unsignedBigInteger'], true)) {
            return is_numeric($valor) ? (int) $valor : $valor;
        }

        $longitud = $this->longitudes($tabla)[$columna] ?? null;

        if ($longitud !== null && is_string($valor) && mb_strlen($valor) > $longitud) {
            $valor = mb_substr($valor, 0, $longitud);
        }

        return $valor;
    }

    /**
     * @return array<string, string>
     */
    private function tipos(string $tabla): array
    {
        if (! isset($this->tiposCache[$tabla])) {
            $this->tiposCache[$tabla] = collect(Schema::getColumnListing($tabla))
                ->mapWithKeys(fn ($c) => [$c => strtolower((string) Schema::getColumnType($tabla, $c))])
                ->all();
        }

        return $this->tiposCache[$tabla];
    }

    /**
     * @return array<string, int|null>
     */
    private function longitudes(string $tabla): array
    {
        if (! isset($this->longitudesCache[$tabla])) {
            $db = (string) config('database.connections.'.config('database.default').'.database');

            $filas = DB::select(
                'SELECT COLUMN_NAME, CHARACTER_MAXIMUM_LENGTH AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
                [$db, $tabla]
            );

            $this->longitudesCache[$tabla] = collect($filas)
                ->mapWithKeys(fn ($f) => [$f->COLUMN_NAME => $f->n !== null ? (int) $f->n : null])
                ->all();
        }

        return $this->longitudesCache[$tabla];
    }

    private function reconstruirRoles(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (ViewPermissions::APP_VIEWS as $view => $hasCrud) {
            Permission::findOrCreate(ViewPermissions::slug($view), 'web');

            if ($hasCrud) {
                foreach (ViewPermissions::CRUD_ACTIONS as $action) {
                    Permission::findOrCreate(ViewPermissions::slug($view).'.'.$action, 'web');
                }
            }
        }

        foreach (ViewPermissions::EXTRA_PERMISSIONS as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        foreach (DB::table('roles')->get() as $rol) {
            $views = json_decode((string) $rol->allowed_views, true) ?: [];

            $permisos = $rol->name === 'Administrador'
                ? Permission::query()->pluck('name')->all()
                : ViewPermissions::permissionsForViews($views);

            $modelo = Role::query()->where('id', $rol->id)->first();

            if ($modelo) {
                $modelo->syncPermissions($permisos);
            }
        }

        foreach (Usuario::withTrashed()->get() as $usuario) {
            if ($usuario->rol && $usuario->roles->isEmpty()) {
                try {
                    $usuario->assignRole($usuario->rol);
                } catch (\Throwable) {
                    $this->warn("    rol inexistente para {$usuario->identificacion}: {$usuario->rol}");
                }
            }
        }

        $this->line('  roles/permisos reconstruidos');
    }

    private function sincronizarConsecutivos(): void
    {
        $mapeo = [
            'facturas' => ['tabla' => 'ventas', 'columna' => 'no_factura'],
            'entregas' => ['tabla' => 'entregas', 'columna' => 'consecutivo'],
            'devoluciones' => ['tabla' => 'devoluciones', 'columna' => 'consecutivo'],
        ];

        foreach ($mapeo as $nombre => $config) {
            $max = DB::table($config['tabla'])
                ->selectRaw("MAX(CAST(REGEXP_REPLACE({$config['columna']}, '[^0-9]', '') AS UNSIGNED)) as m")
                ->value('m');

            if (! $max) {
                continue;
            }

            DB::table('consecutivos')->where('nombre', $nombre)->update([
                'ultimo_valor' => (int) $max,
                'updated_at' => Carbon::now(),
            ]);

            $this->line("  consecutivos {$nombre} = {$max}");
        }
    }
}
