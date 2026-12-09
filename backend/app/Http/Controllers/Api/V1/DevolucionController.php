<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Devoluciones\DevolucionStoreRequest;
use App\Models\Devolucion;
use App\Models\Factura;
use App\Models\Producto;
use App\Support\ConsecutivoService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;

class DevolucionController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Devolucion::class);

        $query = Devolucion::query();

        $term = trim((string) $request->input('q', ''));

        if ($term !== '') {
            $like = '%'.$term.'%';

            $query->where(function (Builder $builder) use ($like): void {
                $builder->where('consecutivo', 'like', $like)
                    ->orWhere('no_factura', 'like', $like)
                    ->orWhere('cliente_nombre', 'like', $like);
            });
        }

        foreach (['factura_id', 'cliente_id', 'estado', 'entrega_id'] as $param) {
            if ($request->filled($param)) {
                $query->where($param, (string) $request->input($param));
            }
        }

        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        return JsonResource::collection(
            $query->orderByDesc('fecha_creacion')->paginate($perPage)->withQueryString()
        );
    }

    public function show(Devolucion $devolucion): JsonResource
    {
        $this->authorize('view', $devolucion);

        return new JsonResource($devolucion->load(['items', 'factura', 'entrega']));
    }

    public function store(DevolucionStoreRequest $request): JsonResponse
    {
        $this->authorize('create', Devolucion::class);

        $data = $request->validated();
        $actor = $request->user();

        $devolucion = DB::transaction(function () use ($data, $actor): Devolucion {
            /** @var Factura $factura */
            $factura = Factura::query()->lockForUpdate()->findOrFail($data['factura_id']);

            abort_if($factura->anulada, 422, 'La factura está anulada.');

            $itemsFactura = $factura->items()->get()->keyBy('producto_id');

            $items = [];
            $total = 0.0;

            foreach ($data['items'] as $fila) {
                $itemFactura = $itemsFactura[$fila['producto_id']] ?? null;

                if ($itemFactura === null) {
                    abort(422, 'El producto no pertenece a la factura.');
                }

                $cantidad = (int) $fila['cantidad_devuelta'];
                $yaDevuelto = (int) DB::table('devolucion_items')
                    ->join('devoluciones', 'devoluciones.id', '=', 'devolucion_items.devolucion_id')
                    ->where('devoluciones.factura_id', $factura->id)
                    ->where('devoluciones.estado', '!=', 'Rechazada')
                    ->where('devolucion_items.producto_id', $fila['producto_id'])
                    ->sum('devolucion_items.cantidad_devuelta');

                if ($cantidad + $yaDevuelto > (int) $itemFactura->cantidad) {
                    abort(422, "No se puede devolver más de lo facturado para {$itemFactura->nombre}: facturado {$itemFactura->cantidad}, ya devuelto {$yaDevuelto}.");
                }

                $precio = round((float) ($fila['precio_unitario'] ?? $itemFactura->precio_unitario), 2);

                $items[] = [
                    'producto_id' => $itemFactura->producto_id,
                    'codigo' => $itemFactura->codigo,
                    'nombre' => $itemFactura->nombre,
                    'motivo' => $fila['motivo'] ?? null,
                    'cantidad_original' => (int) $itemFactura->cantidad,
                    'cantidad_devuelta' => $cantidad,
                    'precio_unitario' => $precio,
                    'subtotal' => round($precio * $cantidad, 2),
                ];

                $total += round($precio * $cantidad, 2);
            }

            $total = round($total, 2);

            $devolucion = Devolucion::query()->create([
                'consecutivo' => ConsecutivoService::next('devoluciones'),
                'factura_id' => $factura->id,
                'no_factura' => $factura->no_factura,
                'cliente_id' => $factura->cliente_id,
                'cliente_nombre' => $factura->nombre_cliente,
                'vendedor' => $factura->vendedor,
                'entrega_id' => $factura->venta?->entregas()->value('id'),
                'total' => $total,
                'motivo' => $data['motivo'] ?? null,
                'estado' => 'Pendiente',
                'creada_por' => $actor->nombre,
                'fecha_creacion' => now(),
                'stock_restaurado' => false,
                'productos_snapshot' => collect($items)->map(fn (array $item): array => [
                    'codigo' => $item['codigo'],
                    'nombre' => $item['nombre'],
                    'cantidad' => $item['cantidad_devuelta'],
                    'precioUnitario' => $item['precio_unitario'],
                    'subtotal' => $item['subtotal'],
                ])->all(),
            ]);

            $devolucion->items()->createMany($items);

            return $devolucion;
        });

        return response()->json([
            'data' => new JsonResource($devolucion->load('items')),
        ], 201);
    }

    public function aprobar(Request $request, Devolucion $devolucion): JsonResponse
    {
        $this->authorize('update', $devolucion);

        if ($devolucion->estado !== 'Pendiente') {
            abort(422, 'Solo se pueden aprobar devoluciones pendientes.');
        }

        DB::transaction(function () use ($request, $devolucion): void {
            if (! $devolucion->stock_restaurado) {
                foreach ($devolucion->items()->get() as $item) {
                    Producto::query()->whereKey($item->producto_id)->increment('stock', $item->cantidad_devuelta);
                }

                $devolucion->stock_restaurado = true;
            }

            $devolucion->estado = 'Aprobada';
            $devolucion->fecha_aprobacion = now();
            $devolucion->aprobada_por = $request->user()->nombre;
            $devolucion->save();

            $factura = $devolucion->factura()->first();

            if ($factura) {
                $factura->forceFill([
                    'vr_devolucion' => round((float) $factura->vr_devolucion + (float) $devolucion->total, 2),
                    'total_devuelto' => round((float) $factura->total_devuelto + (float) $devolucion->total, 2),
                    'devolucion_estado' => 'Aprobada',
                    'devolucion_id' => $devolucion->id,
                ])->save();
            }
        });

        return response()->json(['message' => 'Devolución aprobada.']);
    }

    public function rechazar(Request $request, Devolucion $devolucion): JsonResponse
    {
        $this->authorize('update', $devolucion);

        if ($devolucion->estado !== 'Pendiente') {
            abort(422, 'Solo se pueden rechazar devoluciones pendientes.');
        }

        $motivo = trim((string) $request->input('motivo_rechazo', ''));

        if ($motivo === '') {
            abort(422, 'El motivo del rechazo es obligatorio.');
        }

        DB::transaction(function () use ($devolucion, $motivo, $request): void {
            $devolucion->estado = 'Rechazada';
            $devolucion->motivo_rechazo = $motivo;
            $devolucion->aprobada_por = $request->user()->nombre;
            $devolucion->save();

            $factura = $devolucion->factura()->first();

            if ($factura) {
                $factura->forceFill(['devolucion_estado' => 'Rechazada', 'devolucion_id' => $devolucion->id])->save();
            }
        });

        return response()->json(['message' => 'Devolución rechazada.']);
    }

    public function notaCredito(Devolucion $devolucion): JsonResponse
    {
        $this->authorize('update', $devolucion);

        if ($devolucion->estado !== 'Aprobada') {
            abort(422, 'Solo las devoluciones aprobadas pueden emitir nota crédito.');
        }

        if ($devolucion->consecutivo_nota_credito) {
            abort(422, 'La devolución ya tiene nota crédito.');
        }

        $consecutivo = DB::transaction(fn () => ConsecutivoService::next('facturas'));

        $devolucion->forceFill([
            'consecutivo_nota_credito' => $consecutivo,
            'fecha_nota_credito' => now(),
        ])->save();

        return response()->json([
            'message' => 'Nota crédito emitida.',
            'consecutivo' => $consecutivo,
        ]);
    }
}
