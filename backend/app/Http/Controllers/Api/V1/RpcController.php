<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\LiquidacionGasto;
use App\Models\Venta;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class RpcController extends Controller
{
    public function invoke(Request $request, string $fn): JsonResponse
    {
        if ($fn === 'next_factura_no') {
            $this->authorize('create', Venta::class);
        }

        if ($fn === 'upsert_liquidaciones_gastos') {
            $this->authorize('manage', [LiquidacionGasto::class, 'update']);
        }

        $resultado = match ($fn) {
            'next_factura_no' => $this->nextFacturaNo(),
            'decrementar_stock' => $this->decrementarStock(),
            'upsert_liquidaciones_gastos' => $this->upsertLiquidaciones($request),
            default => null,
        };

        abort_if($resultado === null, 404, "RPC no soportado: {$fn}");

        return response()->json(['data' => $resultado, 'error' => null]);
    }

    /**
     * Devuelve el siguiente consecutivo SIN consumirlo (peek):
     * la venta real lo consume al registrarse.
     */
    private function nextFacturaNo(): string
    {
        $consecutivo = DB::table('consecutivos')->where('nombre', 'facturas')->first();

        $valor = ($consecutivo?->ultimo_valor ?? 0) + 1;
        $padding = (int) ($consecutivo?->padding ?? 6);
        $prefijo = $consecutivo?->prefijo ?? 'FAC-';

        return $prefijo.str_pad((string) $valor, $padding, '0', STR_PAD_LEFT);
    }

    /**
     * El stock ya se descuenta en la creación de la venta; el RPC
     * se mantiene como no-op para compatibilidad con el frontend.
     */
    private function decrementarStock(): array
    {
        return [[
            'success' => true,
            'stock_nuevo' => null,
            'stock_minimo' => null,
            'nombre' => null,
        ]];
    }

    private function upsertLiquidaciones(Request $request): array
    {
        $data = $request->validate([
            'p_vendedor' => ['required', 'string', 'max:255'],
            'p_fecha' => ['required', 'date'],
            'p_gastos_viaje' => ['nullable', 'numeric', 'min:0'],
            'p_descuento_salud' => ['nullable', 'numeric', 'min:0'],
            'p_descuento_vendedor' => ['nullable', 'numeric', 'min:0'],
            'p_efectivo_recibido' => ['nullable', 'numeric', 'min:0'],
        ]);

        $fecha = Carbon::parse($data['p_fecha'])->startOfDay();

        LiquidacionGasto::query()->updateOrCreate(
            ['vendedor' => $data['p_vendedor'], 'fecha' => $fecha],
            [
                'gastos_viaje' => $data['p_gastos_viaje'] ?? 0,
                'descuento_salud' => $data['p_descuento_salud'] ?? 0,
                'descuento_vendedor' => $data['p_descuento_vendedor'] ?? 0,
                'efectivo_recibido' => $data['p_efectivo_recibido'] ?? 0,
            ]
        );

        return [true];
    }
}
