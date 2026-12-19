<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\TableChanged;
use App\Http\Controllers\Controller;
use App\Models\Venta;
use App\Services\VentaService;
use App\Support\DbTables;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class DbController extends Controller
{
    public function index(Request $request, string $table): JsonResponse
    {
        $config = $this->config($table);

        $query = DB::table($table);
        $renames = $config['renames'];
        $tipos = $this->tipos($table);

        $select = trim((string) $request->input('select', '*'));

        if ($select !== '*' && $select !== '') {
            $cols = [];

            foreach (explode(',', $select) as $col) {
                $col = trim($col);
                $nueva = $renames[$col] ?? $col;

                if (in_array($nueva, $this->columnas($table), true)
                    && ! in_array($nueva, DbTables::HIDDEN_COLUMNS, true)) {
                    $cols[] = $nueva;
                }
            }

            if ($cols !== []) {
                $query->select($cols);
            }
        } else {
            $query->select(collect($this->columnas($table))
                ->reject(fn ($c) => in_array($c, DbTables::HIDDEN_COLUMNS, true))
                ->values()
                ->all());
        }

        foreach ($request->query() as $clave => $valor) {
            if (in_array($clave, ['select', 'order', 'limit', 'offset', 'or'], true)) {
                continue;
            }

            [$operador, $columna] = $this->splitOperador($clave, array_keys($renames));

            if ($columna === null || ! in_array($columna, $this->columnas($table), true)) {
                continue;
            }

            $this->aplicarFiltro($query, $operador, $columna, $valor, $tipos);
        }

        if ($or = $request->input('or')) {
            $query->where(function (QueryBuilder $subconsulta) use ($or, $renames, $tipos, $table): void {
                $primero = true;

                foreach ($this->dividirOrFueraParentesis((string) $or) as $clausula) {
                    $partes = explode('.', $clausula, 3);

                    if (count($partes) !== 3) {
                        continue;
                    }

                    [$columna, $operador, $valor] = $partes;
                    $columna = $renames[$columna] ?? $columna;

                    if (! in_array($columna, $this->columnas($table), true)) {
                        continue;
                    }

                    $this->aplicarFiltro($subconsulta, $operador, $columna, $valor, $tipos, $primero ? 'and' : 'or');
                    $primero = false;
                }
            });
        }

        if ($order = $request->input('order')) {
            foreach (explode(',', (string) $order) as $parte) {
                $frag = explode('.', trim($parte));
                $columna = $renames[$frag[0]] ?? $frag[0];

                if (in_array($columna, $this->columnas($table), true)) {
                    $query->orderBy($columna, strtolower($frag[1] ?? 'asc') === 'desc' ? 'desc' : 'asc');
                }
            }
        }

        if ($request->filled('limit')) {
            $query->limit(min(max((int) $request->input('limit'), 1), 2000));
        }

        if ($request->filled('offset')) {
            $query->offset(max((int) $request->input('offset'), 0));
        }

        $filas = $query->get()->map(fn ($fila) => $this->salir($table, (array) $fila, $renames))->all();

        return response()->json(['data' => $filas, 'error' => null]);
    }

    public function store(Request $request, string $table): JsonResponse
    {
        $config = $this->config($table);

        $filas = $request->input('rows', []);

        if (! is_array($filas) || $filas === []) {
            return response()->json(['error' => 'Sin filas para insertar.'], 400);
        }

        if ($table === 'ventas') {
            return $this->insertarVenta($request, $filas);
        }

        $resultados = [];

        foreach ($filas as $fila) {
            $datos = $this->entrar($table, (array) $fila, $config['renames'], true);

            if ($table === 'facturas' && ! empty($datos['venta_id'])) {
                $existente = DB::table('facturas')->where('venta_id', $datos['venta_id'])->first();

                if ($existente) {
                    $resultados[] = $this->salir($table, (array) $existente, $config['renames']);

                    continue;
                }
            }

            if ($table === 'entregas' && ! empty($datos['venta_id'])) {
                $existente = DB::table('entregas')->where('venta_id', $datos['venta_id'])->first();

                if ($existente) {
                    $resultados[] = $this->salir($table, (array) $existente, $config['renames']);

                    continue;
                }
            }

            $datos = $this->normalizarBooleanos($table, $datos);

            $faltantes = array_values(array_diff(
                $this->camposRequeridos($table),
                array_keys($datos)
            ));

            if ($faltantes !== []) {
                return response()->json([
                    'error' => 'Faltan campos obligatorios: '.implode(', ', $faltantes),
                ], 422);
            }

            DB::table($table)->insert($datos);

            if ($table === 'devoluciones') {
                $this->aplicarDevolucionAFactura($datos);
                $this->emitir('facturas', 'update');

                $this->notificar(
                    'Nueva devolución '.($datos['consecutivo'] ?? ''),
                    'Cliente: '.($datos['cliente_nombre'] ?? 'Sin cliente').' · Factura: '.($datos['no_factura'] ?? '-'),
                    'warning',
                    '/dashboard/devoluciones'
                );
            }

            if ($table === 'entregas') {
                $this->notificar(
                    'Nueva entrega '.($datos['consecutivo'] ?? ''),
                    'Pendiente para '.($datos['cliente_nombre'] ?? 'Sin cliente'),
                    'info',
                    '/dashboard/entregas'
                );
            }

            if ($table === 'compras') {
                $this->notificar(
                    'Nueva compra '.($datos['numero_compra'] ?? ''),
                    'Proveedor: '.($datos['proveedor_nombre'] ?? $datos['proveedor_empresa'] ?? 'Sin proveedor'),
                    'info',
                    '/dashboard/compras'
                );
            }

            if ($table === 'clientes') {
                $this->notificar('Nuevo cliente: '.($datos['nombre'] ?? ''), null, 'info', '/dashboard/clientes');
            }

            if ($table === 'productos') {
                $this->notificar('Nuevo producto: '.($datos['nombre'] ?? ''), null, 'info', '/dashboard/inventario');
            }

            if ($table === 'usuarios') {
                $this->notificar('Nuevo usuario: '.($datos['nombre'] ?? ''), null, 'info', '/dashboard/usuarios');
            }

            $this->emitir($table, 'insert');

            $creada = DB::table($table)->where('id', $datos['id'] ?? null)->first();
            $resultados[] = $this->salir($table, (array) ($creada ?? $datos), $config['renames']);
        }

        return response()->json(['data' => $resultados, 'error' => null], 201);
    }

    public function update(Request $request, string $table): JsonResponse
    {
        $config = $this->config($table);

        $query = DB::table($table);
        $tipos = $this->tipos($table);

        foreach ($request->query() as $clave => $valor) {
            [$operador, $columna] = $this->splitOperador($clave, array_keys($config['renames']));

            if ($columna === null) {
                continue;
            }

            $this->aplicarFiltro($query, $operador, $columna, $valor, $tipos);
        }

        $datos = $this->entrar($table, (array) $request->input('values', []), $config['renames']);
        $datos = $this->normalizarBooleanos($table, $datos);

        $afectadas = (clone $query)->count();

        // Para devoluciones: detectar transicion de estado hacia Aprobada
        $aprobadas = [];
        if ($table === 'devoluciones' && ($datos['estado'] ?? null) === 'Aprobada') {
            $aprobadas = (clone $query)
                ->where('estado', '!=', 'Aprobada')
                ->get(['id'])
                ->pluck('id')
                ->all();
        }

        $antesDeActualizar = in_array($table, ['entregas', 'devoluciones', 'facturas', 'ventas'], true)
            ? (clone $query)->get()
            : collect();

        $query->update($datos);

        if ($antesDeActualizar->isNotEmpty() && $datos !== []) {
            foreach ($antesDeActualizar as $antes) {
                $despues = DB::table($table)->where('id', $antes->id)->first();

                if ($despues !== null) {
                    $this->notificarTransicion($table, (array) $antes, (array) $despues);
                }
            }
        }

        if ($aprobadas !== []) {
            foreach ($aprobadas as $id) {
                $fila = (array) DB::table($table)->where('id', $id)->first();

                if (($fila['estado'] ?? null) === 'Aprobada') {
                    $this->aplicarDevolucionAFactura($fila);
                }
            }

            $this->emitir('facturas', 'update');
        }

        $this->emitir($table, 'update');

        return response()->json(['data' => ['affected' => $afectadas], 'error' => null]);
    }

    /**
     * Difunde a los clientes conectados que una tabla cambió (Reverb).
     * Nunca debe romper la petición: si Reverb no responde se ignora.
     */
    private function emitir(string $tabla, string $operacion): void
    {
        try {
            broadcast(new TableChanged($tabla, $operacion));
        } catch (\Throwable) {
            // difusión best-effort
        }
    }

    /**
     * Notifica cambios de estado relevantes (entrega completada/cancelada,
     * devolución aprobada/rechazada, factura o venta anulada).
     */
    private function notificarTransicion(string $table, array $antes, array $despues): void
    {
        $estadoAntes = (string) ($antes['estado'] ?? '');
        $estadoDespues = (string) ($despues['estado'] ?? '');

        if ($table === 'entregas' && $estadoAntes !== $estadoDespues) {
            if ($estadoDespues === 'Entregada') {
                $this->notificar(
                    'Entrega '.($despues['consecutivo'] ?? '').' completada',
                    'Cliente: '.($despues['cliente_nombre'] ?? 'Sin cliente'),
                    'success',
                    '/dashboard/entregas'
                );
            } elseif ($estadoDespues === 'Cancelada') {
                $this->notificar(
                    'Entrega '.($despues['consecutivo'] ?? '').' cancelada',
                    'Cliente: '.($despues['cliente_nombre'] ?? 'Sin cliente'),
                    'warning',
                    '/dashboard/entregas'
                );
            }
        }

        if ($table === 'devoluciones' && $estadoAntes !== $estadoDespues) {
            if ($estadoDespues === 'Aprobada') {
                $this->notificar(
                    'Devolución '.($despues['consecutivo'] ?? '').' aprobada',
                    'Stock restaurado al inventario',
                    'success',
                    '/dashboard/devoluciones'
                );
            } elseif ($estadoDespues === 'Rechazada') {
                $this->notificar(
                    'Devolución '.($despues['consecutivo'] ?? '').' rechazada',
                    'Cliente: '.($despues['cliente_nombre'] ?? 'Sin cliente'),
                    'warning',
                    '/dashboard/devoluciones'
                );
            }
        }

        if ($table === 'facturas' && ! (bool) ($antes['anulada'] ?? false) && (bool) ($despues['anulada'] ?? false)) {
            $this->notificar(
                'Factura '.($despues['no_factura'] ?? '').' anulada',
                'Cliente: '.($despues['nombre_cliente'] ?? 'Sin cliente'),
                'warning',
                '/dashboard/facturacion?preview='.urlencode((string) ($despues['no_factura'] ?? ''))
            );
        }

        if ($table === 'ventas' && $estadoAntes !== 'anulada' && $estadoDespues === 'anulada') {
            $this->notificar(
                'Venta '.($despues['no_venta'] ?? '').' anulada',
                'Cliente: '.($despues['cliente_nombre'] ?? 'Sin cliente'),
                'warning',
                '/dashboard/ventas'
            );
        }
    }

    /**
     * Crea una notificación para todos los usuarios (la visibilidad por rol
     * la resuelve el cliente según el link). Best-effort: nunca rompe la petición.
     */
    private function notificar(string $titulo, ?string $mensaje, string $tipo, ?string $link): void
    {
        try {
            DB::table('notificaciones')->insert([
                'id' => (string) Str::uuid(),
                'titulo' => mb_substr($titulo, 0, 255),
                'mensaje' => $mensaje !== null ? mb_substr($mensaje, 0, 255) : null,
                'tipo' => in_array($tipo, ['info', 'warning', 'success', 'error'], true) ? $tipo : 'info',
                'leida' => 0,
                'usuario_id' => null,
                'link' => $link,
                'created_at' => now(),
            ]);

            $this->emitir('notificaciones', 'insert');
        } catch (\Throwable) {
            // notificación best-effort
        }
    }

    /**
     * Aplica los totales de una devolucion aprobada a su factura
     * (equivale a DevolucionController::aprobar para inserciones directas
     * por el adaptador /db).
     */
    private function aplicarDevolucionAFactura(array $devolucion): void
    {
        $facturaId = $devolucion['factura_id'] ?? null;
        $total = (float) ($devolucion['total'] ?? 0);

        if (empty($facturaId) || $total <= 0) {
            return;
        }

        $factura = DB::table('facturas')->where('id', $facturaId)->first();

        if ($factura === null) {
            return;
        }

        DB::table('facturas')->where('id', $facturaId)->update([
            'vr_devolucion' => round((float) $factura->vr_devolucion + $total, 2),
            'total_devuelto' => round((float) $factura->total_devuelto + $total, 2),
            'devolucion_estado' => 'Aprobada',
            'devolucion_id' => $devolucion['id'] ?? null,
        ]);
    }

    public function destroy(Request $request, string $table): JsonResponse
    {
        $config = $this->config($table);
        $tipos = $this->tipos($table);

        $query = DB::table($table);

        foreach ($request->query() as $clave => $valor) {
            [$operador, $columna] = $this->splitOperador($clave, array_keys($config['renames']));

            if ($columna === null) {
                continue;
            }

            $this->aplicarFiltro($query, $operador, $columna, $valor, $tipos);
        }

        if ($table === 'ventas') {
            $actor = $request->user();

            foreach ($query->get(['id']) as $fila) {
                $venta = Venta::query()->find($fila->id);

                if ($venta && $venta->estado !== 'anulada') {
                    $this->authorize('delete', $venta);
                    VentaService::cancelar($venta, (string) $request->input('motivo', ''), $actor);

                    $this->notificar(
                        'Venta '.($venta->no_venta ?? '').' anulada',
                        'Cliente: '.($venta->cliente_nombre ?? 'Sin cliente'),
                        'warning',
                        '/dashboard/ventas'
                    );

                    if (! empty($venta->no_factura)) {
                        $this->notificar(
                            'Factura '.$venta->no_factura.' anulada',
                            'Cliente: '.($venta->cliente_nombre ?? 'Sin cliente'),
                            'warning',
                            '/dashboard/facturacion?preview='.urlencode((string) $venta->no_factura)
                        );
                    }
                }
            }

            $this->emitir('ventas', 'update');

            return response()->json(['data' => ['ok' => true], 'error' => null]);
        }

        // Notificaciones de eliminación: capturar nombres antes de borrar
        $eliminadas = in_array($table, ['clientes', 'productos', 'usuarios'], true)
            ? (clone $query)->get(['id', 'nombre'])->all()
            : [];

        $afectadas = $query->count();
        $query->delete();

        foreach ($eliminadas as $fila) {
            $titulo = match ($table) {
                'clientes' => 'Cliente eliminado: ',
                'productos' => 'Producto eliminado: ',
                default => 'Usuario eliminado: ',
            };

            $this->notificar(
                $titulo.((array) $fila)['nombre'],
                null,
                'warning',
                $table === 'clientes' ? '/dashboard/clientes' : ($table === 'productos' ? '/dashboard/inventario' : '/dashboard/usuarios')
            );
        }

        $this->emitir($table, 'delete');

        return response()->json(['data' => ['affected' => $afectadas], 'error' => null]);
    }

    private function insertarVenta(Request $request, array $filas): JsonResponse
    {
        $this->authorize('create', Venta::class);

        $actor = $request->user();
        $resultados = [];

        foreach ($filas as $fila) {
            $fila = (array) $fila;

            $payload = [
                'cliente_id' => $fila['cliente_id'] ?? null,
                'fecha' => $fila['fecha'] ?? now(),
                'items' => collect($fila['items'] ?? [])->map(fn ($item): array => [
                    'producto_id' => $item['producto_id'] ?? '',
                    'cantidad' => $item['cantidad'] ?? 1,
                    'precio_unitario' => $item['precio_unitario'] ?? 0,
                    'descuento_porcentaje' => $item['descuento_porcentaje'] ?? 0,
                ])->all(),
                'descuento_global' => $fila['descuento_global'] ?? 0,
                'condicion_pago' => $fila['condicion_pago'] ?? 'Contado',
                'metodo_pago' => $fila['metodo_pago'] ?? 'Efectivo',
                'no_afecta_inventario' => filter_var($fila['no_afecta_inventario'] ?? false, FILTER_VALIDATE_BOOLEAN),
                'vendedor_id' => $fila['vendedor_id'] ?? $actor->id,
            ];

            [$venta, $factura] = VentaService::create($payload, $actor);

            $this->emitir('ventas', 'insert');
            $this->emitir('facturas', 'insert');
            $this->emitir('productos', 'update');

            $this->notificar(
                'Nueva venta '.($factura->no_factura ?? $venta->no_venta ?? ''),
                'Cliente: '.($venta->cliente_nombre ?? 'Sin cliente'),
                'success',
                '/dashboard/facturacion?preview='.urlencode((string) ($factura->no_factura ?? ''))
            );

            foreach ($venta->entregas as $entrega) {
                $this->notificar(
                    'Nueva entrega '.($entrega->consecutivo ?? ''),
                    'Pendiente para '.($entrega->cliente_nombre ?? $venta->cliente_nombre ?? 'Sin cliente'),
                    'info',
                    '/dashboard/entregas'
                );
            }

            $salida = $this->salir('ventas', $venta->toArray(), DbTables::config('ventas')['renames']);
            $salida['items'] = $venta->items_snapshot;
            $salida['id'] = $venta->id;

            $resultados[] = $salida;
        }

        return response()->json(['data' => $resultados, 'error' => null], 201);
    }

    private function config(string $table): array
    {
        $config = DbTables::config($table);

        abort_if($config === null, 404, 'Tabla no soportada.');

        return $config;
    }

    /**
     * @return array{0: string, 1: string|null}
     */
    private function splitOperador(string $clave, array $clavesRenombradas): array
    {
        foreach (['eq', 'gte', 'lte', 'like', 'ilike', 'neq', 'is'] as $operador) {
            $prefijo = $operador.'_';

            if (str_starts_with($clave, $prefijo)) {
                $columna = substr($clave, strlen($prefijo));

                return [$operador, $columna];
            }
        }

        return ['eq', null];
    }

    private function aplicarFiltro(QueryBuilder $query, string $operador, string $columna, mixed $valor, array $tipos, string $boolean = 'and'): void
    {
        $tipo = $tipos[$columna] ?? 'string';

        if (in_array($tipo, ['boolean', 'bool', 'tinyint'], true) && is_string($valor)) {
            $valor = in_array(strtolower($valor), ['true', 't', '1'], true) ? 1 : 0;
        }

        match ($operador) {
            'gte' => $query->where($columna, '>=', $valor, $boolean),
            'lte' => $query->where($columna, '<=', $valor, $boolean),
            'neq' => $query->where($columna, '!=', $valor, $boolean),
            'like' => $query->where($columna, 'like', "%{$valor}%", $boolean),
            'ilike' => $query->whereRaw("LOWER({$columna}) LIKE ?", [mb_strtolower((string) $valor)], $boolean),
            'in' => $query->whereIn($columna, $this->parseListaIn((string) $valor), $boolean),
            'is' => $valor === 'null' ? $query->whereNull($columna, $boolean) : $query->where($columna, $valor, $boolean),
            default => $query->where($columna, $valor, $boolean),
        };
    }

    /**
     * Convierte `("A","B","C")` (PostgREST) en una lista PHP.
     *
     * @return list<string>
     */
    /**
     * Divide el valor del filtro `or` en cláusulas separadas por coma,
     * ignorando las comas dentro de paréntesis (ej: codigo.in.("1","2")).
     */
    /**
     * Columnas NOT NULL sin valor por defecto (obligatorias al insertar).
     * Excluye id, timestamps, auto-incrementales y columnas generadas.
     */
    private function camposRequeridos(string $table): array
    {
        return Cache::remember("db.required_cols.{$table}", 300, function () use ($table) {
            return collect(Schema::getColumns($table))
                ->reject(fn ($col) => ($col['nullable'] ?? false) === true)
                ->reject(fn ($col) => ($col['auto_increment'] ?? false) === true)
                ->reject(fn ($col) => ($col['generation'] ?? null) !== null)
                ->reject(fn ($col) => ($col['default'] ?? null) !== null)
                ->reject(fn ($col) => in_array($col['name'], ['id', 'created_at', 'updated_at'], true))
                ->pluck('name')
                ->values()
                ->all();
        });
    }

    private function dividirOrFueraParentesis(string $valor): array
    {
        $partes = [];
        $actual = '';
        $profundidad = 0;

        foreach (mb_str_split($valor) as $caracter) {
            if ($caracter === '(') {
                $profundidad++;
            } elseif ($caracter === ')') {
                $profundidad = max(0, $profundidad - 1);
            }

            if ($caracter === ',' && $profundidad === 0) {
                $partes[] = trim($actual);
                $actual = '';

                continue;
            }

            $actual .= $caracter;
        }

        if (trim($actual) !== '') {
            $partes[] = trim($actual);
        }

        return $partes;
    }

    private function parseListaIn(string $valor): array
    {
        $limpio = trim($valor);
        $limpio = preg_replace('/^\(|\)$/', '', $limpio) ?? $limpio;

        return array_values(array_filter(array_map(
            fn ($v) => trim(trim($v), '"\''),
            explode(',', $limpio)
        ), fn ($v) => $v !== ''));
    }

    private function entrar(string $table, array $fila, array $renames, bool $generarId = false): array
    {
        $columnas = $this->columnas($table);
        $tipos = $this->tipos($table);
        $datos = [];

        foreach ($fila as $clave => $valor) {
            $nueva = $renames[$clave] ?? $clave;

            if (! in_array($nueva, $columnas, true) || in_array($nueva, DbTables::HIDDEN_COLUMNS, true)) {
                continue;
            }

            $tipo = $tipos[$nueva] ?? 'string';

            if (is_array($valor)) {
                $valor = json_encode($valor, JSON_UNESCAPED_UNICODE);
            }

            if ($valor !== null && in_array($tipo, ['date', 'datetime', 'timestamp'], true) && is_string($valor)) {
                try {
                    $valor = Carbon::parse($valor)->setTimezone('America/Bogota')->format('Y-m-d H:i:s');
                } catch (\Throwable) {
                    $valor = null;
                }
            }

            $datos[$nueva] = $valor;
        }

        if ($generarId && in_array('id', $columnas, true) && ! isset($datos['id'])) {
            $datos['id'] = (string) Str::uuid();
        }

        return $datos;
    }

    private function salir(string $table, array $fila, array $renames): array
    {
        $inversos = array_flip($renames);
        $tipos = $this->tipos($table);
        $salida = [];

        foreach ($fila as $clave => $valor) {
            if (in_array($clave, DbTables::HIDDEN_COLUMNS, true)) {
                continue;
            }

            $tipo = $tipos[$clave] ?? 'string';

            $esJson = in_array($tipo, ['json', 'jsonarray'], true)
                || in_array($clave, [
                    'items_snapshot', 'productos_snapshot', 'historial_pagos_snapshot',
                    'factura_config', 'allowed_views',
                ], true);

            if ($esJson && is_string($valor)) {
                $decodificado = json_decode($valor, true);
                $valor = json_last_error() === JSON_ERROR_NONE ? $decodificado : $valor;
            }

            $salida[$inversos[$clave] ?? $clave] = $valor;
        }

        return $salida;
    }

    /**
     * @return list<string>
     */
    private function columnas(string $table): array
    {
        return Cache::remember(
            "db_schema_columnas_{$table}",
            3600,
            fn (): array => Schema::getColumnListing($table)
        );
    }

    /**
     * @return array<string, string>
     */
    private function tipos(string $table): array
    {
        return Cache::remember(
            "db_schema_tipos_{$table}",
            3600,
            function () use ($table): array {
                $db = (string) config('database.connections.'.config('database.default').'.database');

                $filas = DB::select(
                    'SELECT COLUMN_NAME, DATA_TYPE FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?',
                    [$db, $table]
                );

                return collect($filas)
                    ->mapWithKeys(fn ($f) => [$f->COLUMN_NAME => strtolower((string) $f->DATA_TYPE)])
                    ->all();
            }
        );
    }

    private function normalizarBooleanos(string $table, array $datos): array
    {
        $tipos = $this->tipos($table);

        foreach ($datos as $columna => $valor) {
            $tipo = $tipos[$columna] ?? 'string';

            if (in_array($tipo, ['boolean', 'bool', 'tinyint'], true) && is_bool($valor)) {
                $datos[$columna] = $valor ? 1 : 0;
            }

            if (in_array($tipo, ['boolean', 'bool', 'tinyint'], true) && is_string($valor)) {
                $datos[$columna] = in_array(strtolower($valor), ['true', 't', '1'], true) ? 1 : 0;
            }
        }

        return $datos;
    }
}
