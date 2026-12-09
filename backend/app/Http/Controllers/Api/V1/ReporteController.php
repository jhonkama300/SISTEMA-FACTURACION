<?php

namespace App\Http\Controllers\Api\V1;

use App\Exports\InventarioExport;
use App\Exports\VentasExport;
use App\Http\Controllers\Controller;
use App\Models\Gasto;
use App\Models\Producto;
use App\Models\Venta;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ReporteController extends Controller
{
    public function ventas(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Venta::class);

        $query = Venta::query()->where('estado', '!=', 'anulada');

        if ($request->filled('fecha_from')) {
            $query->where('fecha', '>=', $request->input('fecha_from'));
        }

        if ($request->filled('fecha_to')) {
            $query->where('fecha', '<=', $request->input('fecha_to'));
        }

        if ($request->filled('vendedor_id')) {
            $query->where('vendedor_id', (string) $request->input('vendedor_id'));
        }

        $resumen = (clone $query)
            ->selectRaw('COUNT(*) as total_ventas, COALESCE(SUM(total),0) as total_facturado, COALESCE(SUM(subtotal),0) as subtotal, COALESCE(SUM(descuento_total),0) as descuentos')
            ->first();

        $porVendedor = $query->groupBy('vendedor')
            ->selectRaw('vendedor, COUNT(*) as ventas, COALESCE(SUM(total),0) as total')
            ->orderByDesc('total')
            ->get();

        // Top productos vendidos (agregado desde factura_items; evita traer snapshots)
        $itemsQuery = DB::table('factura_items')
            ->join('facturas', 'facturas.id', '=', 'factura_items.factura_id')
            ->where('facturas.anulada', false);

        if ($request->filled('fecha_from')) {
            $itemsQuery->where('facturas.fecha', '>=', $request->input('fecha_from'));
        }

        if ($request->filled('fecha_to')) {
            $itemsQuery->where('facturas.fecha', '<=', $request->input('fecha_to'));
        }

        $topProductos = $itemsQuery
            ->groupBy('factura_items.producto_id', 'factura_items.nombre')
            ->selectRaw('factura_items.nombre as nombre, SUM(factura_items.cantidad) as cantidad, COALESCE(SUM(factura_items.total),0) as total')
            ->orderByDesc('total')
            ->limit(8)
            ->get();

        // Histórico importado: los items viven en productos_snapshot (JSON).
        // Se agregan los que no existan ya en el agregado de tabla.
        if ($topProductos->isEmpty()) {
            $mapa = [];

            $snapshotsQuery = DB::table('facturas')
                ->select('productos_snapshot')
                ->whereNull('deleted_at')
                ->where('anulada', false);

            if ($request->filled('fecha_from')) {
                $snapshotsQuery->where('fecha', '>=', $request->input('fecha_from'));
            }

            if ($request->filled('fecha_to')) {
                $snapshotsQuery->where('fecha', '<=', $request->input('fecha_to'));
            }

            $facturasConSnapshot = $snapshotsQuery->get();

            foreach ($facturasConSnapshot as $factura) {
                $items = json_decode((string) $factura->productos_snapshot, true);

                if (! is_array($items)) {
                    continue;
                }

                foreach ($items as $item) {
                    $nombre = (string) ($item['nombre'] ?? $item['descripcion'] ?? 'Sin nombre');
                    $mapa[$nombre] ??= ['nombre' => $nombre, 'cantidad' => 0, 'total' => 0];
                    $mapa[$nombre]['cantidad'] += (int) ($item['cantidad'] ?? 0);
                    $mapa[$nombre]['total'] += (float) ($item['total'] ?? $item['subtotal'] ?? 0);
                }
            }

            $topProductos = collect($mapa)
                ->sortByDesc('total')
                ->take(8)
                ->values();
        }

        return response()->json([
            'data' => [
                'resumen' => $resumen,
                'por_vendedor' => $porVendedor,
                'top_productos' => $topProductos,
            ],
        ]);
    }

    public function inventario(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Producto::class);

        $productos = Producto::query()
            ->orderBy('nombre')
            ->get(['id', 'codigo', 'nombre', 'stock', 'stock_minimo', 'precio_compra', 'precio_venta', 'categoria']);

        $bajoStock = $productos->filter(fn ($p) => $p->stock <= $p->stock_minimo)->values();

        $valorInventario = $productos->sum(fn ($p) => (float) $p->stock * (float) $p->precio_compra);

        return response()->json([
            'data' => [
                'resumen' => [
                    'total_productos' => $productos->count(),
                    'productos_bajo_stock' => $bajoStock->count(),
                    'valor_inventario' => round($valorInventario, 2),
                ],
                'bajo_stock' => $bajoStock,
            ],
        ]);
    }

    public function gastos(Request $request): JsonResponse
    {
        $this->authorize('viewAny', Gasto::class);

        $query = Gasto::query();

        if ($request->filled('fecha_from')) {
            $query->where('fecha', '>=', $request->input('fecha_from'));
        }

        if ($request->filled('fecha_to')) {
            $query->where('fecha', '<=', $request->input('fecha_to'));
        }

        $resumen = (clone $query)
            ->selectRaw('COUNT(*) as total_gastos, COALESCE(SUM(valor),0) as total_gastado, COALESCE(SUM(saldo_pendiente),0) as saldo_pendiente')
            ->first();

        $porCategoria = $query->groupBy('categoria')
            ->selectRaw('COALESCE(categoria, \'Sin categoría\') as categoria, COUNT(*) as gastos, COALESCE(SUM(valor),0) as total')
            ->orderByDesc('total')
            ->get();

        return response()->json([
            'data' => [
                'resumen' => $resumen,
                'por_categoria' => $porCategoria,
            ],
        ]);
    }

    public function export(Request $request): BinaryFileResponse
    {
        $data = $request->validate([
            'tipo' => ['required', 'in:ventas,inventario'],
            'fecha_from' => ['nullable', 'date'],
            'fecha_to' => ['nullable', 'date'],
            'vendedor_id' => ['nullable', 'string'],
            'estado' => ['nullable', 'string', 'max:30'],
            'categoria_id' => ['nullable', 'string'],
            'proveedor_id' => ['nullable', 'string'],
            'solo_bajo_stock' => ['nullable', 'boolean'],
            'formato' => ['nullable', 'in:xlsx,csv'],
        ]);

        $formato = $data['formato'] ?? 'xlsx';

        if ($data['tipo'] === 'ventas') {
            $this->authorize('viewAny', Venta::class);

            $archivo = new VentasExport([
                'fecha_from' => $data['fecha_from'] ?? null,
                'fecha_to' => $data['fecha_to'] ?? null,
                'vendedor_id' => $data['vendedor_id'] ?? null,
                'estado' => $data['estado'] ?? null,
            ]);

            $nombre = 'ventas-'.now()->format('Ymd-His').'.'.$formato;
        } else {
            $this->authorize('viewAny', Producto::class);

            $archivo = new InventarioExport([
                'categoria_id' => $data['categoria_id'] ?? null,
                'proveedor_id' => $data['proveedor_id'] ?? null,
                'solo_bajo_stock' => $data['solo_bajo_stock'] ?? false,
            ]);

            $nombre = 'inventario-'.now()->format('Ymd-His').'.'.$formato;
        }

        return Excel::download($archivo, $nombre);
    }
}
