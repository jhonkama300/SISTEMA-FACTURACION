<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Producto;
use App\Support\ConsecutivoService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class UtilController extends Controller
{
    /**
     * Consecutivo atomico por tabla (reemplaza el rpc next_factura_no).
     */
    public function nextConsecutivo(Request $request): JsonResponse
    {
        $data = $request->validate([
            'tabla' => ['required', 'string', 'in:facturas,entregas,devoluciones,ventas,compras'],
        ]);

        return response()->json([
            'data' => ConsecutivoService::next($data['tabla']),
            'error' => null,
        ]);
    }

    /**
     * Descuento de stock atomico (reemplaza el rpc decrementar_stock).
     */
    public function decrementarStock(Request $request): JsonResponse
    {
        $data = $request->validate([
            'p_id' => ['required', 'string'],
            'p_cantidad' => ['required', 'integer', 'min:1'],
        ]);

        $resultado = DB::transaction(function () use ($data): array {
            /** @var Producto|null $producto */
            $producto = Producto::query()->lockForUpdate()->find($data['p_id']);

            if ($producto === null) {
                return [
                    'success' => false,
                    'error' => 'Producto no encontrado.',
                    'nombre' => '',
                    'stock_actual' => 0,
                    'stock_minimo' => 10,
                ];
            }

            if ((int) $producto->stock < $data['p_cantidad']) {
                return [
                    'success' => false,
                    'error' => 'Stock insuficiente.',
                    'nombre' => $producto->nombre,
                    'stock_actual' => (int) $producto->stock,
                    'stock_minimo' => (int) $producto->stock_minimo,
                ];
            }

            $producto->stock = (int) $producto->stock - $data['p_cantidad'];
            $producto->save();

            return [
                'success' => true,
                'nombre' => $producto->nombre,
                'stock_nuevo' => (int) $producto->stock,
                'stock_minimo' => (int) $producto->stock_minimo,
                'stock_actual' => (int) $producto->stock,
            ];
        });

        return response()->json([
            'data' => [$resultado],
            'error' => null,
        ]);
    }

    /**
     * Guarda los gastos de liquidacion de un vendedor por fecha
     * (reemplaza el rpc upsert_liquidaciones_gastos).
     */
    public function upsertLiquidaciones(Request $request): JsonResponse
    {
        $data = $request->validate([
            'p_vendedor' => ['required', 'string'],
            'p_fecha' => ['required', 'date'],
            'p_gastos_viaje' => ['required', 'numeric'],
            'p_descuento_salud' => ['required', 'numeric'],
            'p_descuento_vendedor' => ['required', 'numeric'],
            'p_efectivo_recibido' => ['required', 'numeric'],
        ]);

        DB::table('liquidaciones_gastos')->updateOrInsert(
            [
                'vendedor' => $data['p_vendedor'],
                'fecha' => $data['p_fecha'],
            ],
            [
                'gastos_viaje' => $data['p_gastos_viaje'],
                'descuento_salud' => $data['p_descuento_salud'],
                'descuento_vendedor' => $data['p_descuento_vendedor'],
                'efectivo_recibido' => $data['p_efectivo_recibido'],
                'updated_at' => now(),
                'created_at' => now(),
            ]
        );

        return response()->json(['data' => null, 'error' => null]);
    }
}
