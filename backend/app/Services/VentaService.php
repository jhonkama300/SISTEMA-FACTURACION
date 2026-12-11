<?php

namespace App\Services;

use App\Events\VentaRegistrada;
use App\Models\Cliente;
use App\Models\Entrega;
use App\Models\Factura;
use App\Models\Producto;
use App\Models\Usuario;
use App\Models\Venta;
use App\Support\ConsecutivoService;
use App\Support\SuperUser;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class VentaService
{
    /**
     * Crea una venta transaccional (venta + factura + items + stock).
     *
     * @param  array<string, mixed>  $data
     * @return array{0: Venta, 1: Factura}
     *
     * @throws HttpResponseException|ValidationException
     */
    public static function create(array $data, Usuario $actor): array
    {
        $vendedorId = self::resolveVendedorId($actor, $data['vendedor_id'] ?? null);

        $cliente = isset($data['cliente_id'])
            ? Cliente::query()->find($data['cliente_id'])
            : null;

        $noAfectaInventario = (bool) ($data['no_afecta_inventario'] ?? false);
        $descuentoGlobal = round((float) ($data['descuento_global'] ?? 0), 2);
        // El frontend envia ISO en UTC ("...Z"); convertir a la zona horaria de la app
        // (America/Bogota) para que la fecha guardada sea la hora local de la venta.
        $fecha = isset($data['fecha'])
            ? Carbon::parse($data['fecha'])->setTimezone(config('app.timezone'))
            : now();

        return DB::transaction(function () use ($data, $actor, $vendedorId, $cliente, $noAfectaInventario, $descuentoGlobal, $fecha): array {
            $noFactura = ConsecutivoService::next('facturas');

            $vendedorNombre = $actor->nombre;

            if ($actor->id !== $vendedorId) {
                $vendedorNombre = (string) (DB::table('usuarios')->where('id', $vendedorId)->value('nombre') ?? $actor->nombre);
            }

            $productos = Producto::query()
                ->whereIn('id', collect($data['items'])->pluck('producto_id'))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $items = [];
            $subtotal = 0.0;
            $descuentoItems = 0.0;

            foreach ($data['items'] as $fila) {
                /** @var Producto $producto */
                $producto = $productos[$fila['producto_id']] ?? null;

                if ($producto === null) {
                    abort(422, 'Producto no encontrado.');
                }

                $cantidad = (int) $fila['cantidad'];
                $precioUnitario = round((float) $fila['precio_unitario'], 2);
                $porcentaje = round((float) ($fila['descuento_porcentaje'] ?? 0), 2);
                $bruto = round($precioUnitario * $cantidad * $porcentaje / 100, 2);
                $lineaSubtotal = round($precioUnitario * $cantidad - $bruto, 2);

                if (! $noAfectaInventario && $producto->stock < $cantidad) {
                    abort(422, "Stock insuficiente para {$producto->nombre}: disponible {$producto->stock}, requerido {$cantidad}.");
                }

                $items[] = [
                    'producto_id' => $producto->id,
                    'codigo' => $producto->codigo,
                    'nombre' => $producto->nombre,
                    'cantidad' => $cantidad,
                    'precio_unitario' => $precioUnitario,
                    'descuento_porcentaje' => $porcentaje,
                    'descuento_bruto' => $bruto,
                    'subtotal' => $lineaSubtotal,
                ];

                $subtotal += $lineaSubtotal;
                $descuentoItems += $bruto;
            }

            $subtotal = round($subtotal, 2);
            $descuentoTotal = round($descuentoItems + $descuentoGlobal, 2);
            $total = round($subtotal - $descuentoGlobal, 2);

            $venta = Venta::query()->create([
                'no_venta' => $noFactura,
                'no_factura' => $noFactura,
                'fecha' => $fecha,
                'cliente_id' => $cliente?->id,
                'cliente_nombre' => $cliente?->nombre ?? 'Consumidor final',
                'poblacion' => $cliente?->poblacion,
                'total' => $total,
                'subtotal' => $subtotal,
                'descuento_total' => $descuentoTotal,
                'descuento_global' => $descuentoGlobal,
                'vendedor' => $vendedorNombre,
                'vendedor_id' => $vendedorId,
                'vendedor_nombre' => $vendedorNombre,
                'estado' => 'completada',
                'no_afecta_inventario' => $noAfectaInventario,
                'condicion_pago' => $data['condicion_pago'] ?? 'Contado',
                'metodo_pago' => $data['metodo_pago'] ?? 'Efectivo',
                'items_snapshot' => $items,
            ]);

            $venta->items()->createMany($items);

            if (! $noAfectaInventario) {
                foreach ($items as $item) {
                    $producto = $productos[$item['producto_id']];
                    $producto->stock -= $item['cantidad'];
                    $producto->save();
                }
            }

            $factura = Factura::query()->create([
                'venta_id' => $venta->id,
                'no_factura' => $noFactura,
                'fecha' => $fecha,
                'nombre_cliente' => $venta->cliente_nombre,
                'razon_social' => $cliente?->negocio ?? 'N/A',
                'poblacion' => $cliente?->poblacion ?? 'N/A',
                'direccion' => $cliente?->direccion,
                'telefono' => $cliente?->telefono,
                'nit' => $cliente?->nit ?? '0',
                'vendedor' => $venta->vendedor,
                'cliente_id' => $venta->cliente_id,
                'vr_factura' => $total,
                'total' => $total,
                'subtotal' => $subtotal,
                'descuento_global' => $descuentoGlobal,
                'descuento_total' => $descuentoTotal,
                'iva' => 0,
                'iva_aplicable' => false,
                'estado' => 'Pendiente',
                'condicion_pago' => $venta->condicion_pago,
                'metodo_pago' => $venta->metodo_pago,
                'tipo' => 'venta',
                'no_afecta_inventario' => $noAfectaInventario,
                'abono' => 0,
                'vr_devolucion' => 0,
                'anulada' => false,
                'productos_snapshot' => collect($items)->map(fn (array $item): array => [
                    'codigo' => $item['codigo'],
                    'referencia' => $item['codigo'],
                    'nombre' => $item['nombre'],
                    'descripcion' => $item['nombre'],
                    'cantidad' => $item['cantidad'],
                    'precioUnitario' => $item['precio_unitario'],
                    'vrVenta' => $item['precio_unitario'],
                    'descuentoPorcentaje' => $item['descuento_porcentaje'],
                    'descuentoBruto' => $item['descuento_bruto'],
                    'subtotal' => $item['subtotal'],
                    'total' => $item['subtotal'],
                ])->all(),
            ]);

            $factura->items()->createMany(collect($items)->map(fn (array $item): array => [
                'producto_id' => $item['producto_id'],
                'codigo' => $item['codigo'],
                'referencia' => $item['codigo'],
                'nombre' => $item['nombre'],
                'descripcion' => $item['nombre'],
                'cantidad' => $item['cantidad'],
                'precio_unitario' => $item['precio_unitario'],
                'vr_venta' => $item['precio_unitario'],
                'descuento_porcentaje' => $item['descuento_porcentaje'],
                'descuento_bruto' => $item['descuento_bruto'],
                'subtotal' => $item['subtotal'],
                'total' => $item['subtotal'],
            ])->all());

            if (! empty($data['distribuidor_id']) && $cliente) {
                $distribuidor = DB::table('usuarios')->where('id', $data['distribuidor_id'])->first();

                Entrega::query()->create([
                    'consecutivo' => ConsecutivoService::next('entregas'),
                    'venta_id' => $venta->id,
                    'no_factura' => $noFactura,
                    'cliente_id' => $cliente->id,
                    'cliente_nombre' => $cliente->nombre,
                    'cliente_poblacion' => $cliente->poblacion,
                    'cliente_direccion' => $cliente->direccion,
                    'cliente_telefono' => $cliente->telefono,
                    'cliente_negocio' => $cliente->negocio,
                    'productos_snapshot' => collect($items)->map(fn (array $item): array => [
                        'nombre' => $item['nombre'],
                        'codigo' => $item['codigo'],
                        'cantidad' => $item['cantidad'],
                        'precioUnitario' => $item['precio_unitario'],
                        'subtotal' => $item['subtotal'],
                        'descuentoPorcentaje' => $item['descuento_porcentaje'],
                    ])->all(),
                    'total' => $total,
                    'estado' => 'Pendiente',
                    'fecha_creacion' => $fecha,
                    'distribuidor_id' => $data['distribuidor_id'],
                    'distribuidor_nombre' => $distribuidor->nombre ?? 'No asignado',
                ]);
            }

            broadcast(new VentaRegistrada($venta))->toOthers();

            return [$venta->load(['items', 'factura', 'entregas']), $factura];
        });
    }

    public static function cancelar(Venta $venta, ?string $motivo, Usuario $actor): void
    {
        DB::transaction(function () use ($venta, $motivo, $actor): void {
            $venta->estado = 'anulada';
            $venta->save();

            $factura = $venta->factura()->first();

            if ($factura) {
                $factura->forceFill([
                    'estado' => 'Anulada',
                    'anulada' => true,
                    'motivo_anulacion' => (string) $motivo,
                    'fecha_anulacion' => now(),
                    'anulada_por' => $actor->nombre,
                ])->save();
            }

            if (! $venta->no_afecta_inventario) {
                foreach ($venta->items()->get() as $item) {
                    Producto::query()
                        ->whereKey($item->producto_id)
                        ->increment('stock', $item->cantidad);
                }
            }
        });
    }

    private static function resolveVendedorId(Usuario $actor, ?string $solicitado): string
    {
        if ($solicitado && $solicitado !== $actor->id) {
            $puedeAsignar = SuperUser::is($actor)
                || (is_string($actor->rol) && $actor->rol === 'Administrador')
                || $actor->can('usuarios');

            if (! $puedeAsignar) {
                abort(403, 'No puedes registrar ventas a nombre de otro vendedor.');
            }

            return $solicitado;
        }

        return $actor->id;
    }
}
