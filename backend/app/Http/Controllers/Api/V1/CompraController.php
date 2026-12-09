<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Compras\CompraStoreRequest;
use App\Models\Compra;
use App\Models\Gasto;
use App\Models\Producto;
use App\Models\Proveedor;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class CompraController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Compra::class);

        $query = Compra::query();

        $term = trim((string) $request->input('q', ''));

        if ($term !== '') {
            $like = '%'.$term.'%';

            $query->where(function (Builder $builder) use ($like): void {
                $builder->where('numero_compra', 'like', $like)
                    ->orWhere('proveedor_nombre', 'like', $like);
            });
        }

        foreach (['proveedor_id', 'estado'] as $param) {
            if ($request->filled($param)) {
                $query->where($param, (string) $request->input($param));
            }
        }

        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        return JsonResource::collection(
            $query->orderByDesc('fecha')->paginate($perPage)->withQueryString()
        );
    }

    public function show(Compra $compra): JsonResource
    {
        $this->authorize('view', $compra);

        return new JsonResource($compra->load(['items', 'proveedor', 'gastos']));
    }

    public function store(CompraStoreRequest $request): JsonResponse
    {
        $this->authorize('create', Compra::class);

        $data = $request->validated();
        $actor = $request->user();

        $compra = DB::transaction(function () use ($data, $actor): Compra {
            /** @var Proveedor $proveedor */
            $proveedor = Proveedor::query()->lockForUpdate()->findOrFail($data['proveedor_id']);

            $productos = Producto::query()
                ->whereIn('id', collect($data['items'])->pluck('producto_id'))
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $items = [];
            $subtotal = 0.0;

            foreach ($data['items'] as $fila) {
                /** @var Producto $producto */
                $producto = $productos[$fila['producto_id']] ?? null;

                if ($producto === null) {
                    abort(422, 'Producto no encontrado.');
                }

                $cantidad = (int) $fila['cantidad'];
                $precio = round((float) $fila['precio_unitario'], 2);
                $lineaSubtotal = round($precio * $cantidad, 2);

                $items[] = [
                    'producto_id' => $producto->id,
                    'codigo' => $producto->codigo,
                    'nombre' => $producto->nombre,
                    'cantidad' => $cantidad,
                    'precio_unitario' => $precio,
                    'descuento' => round((float) ($fila['descuento'] ?? 0), 2),
                    'subtotal' => $lineaSubtotal,
                    'total' => $lineaSubtotal,
                ];

                $subtotal += $lineaSubtotal;
            }

            $subtotal = round($subtotal, 2);
            $incluirIva = (bool) ($data['incluir_iva'] ?? false);
            $iva = $incluirIva ? round($subtotal * 0.19, 2) : 0.0;
            $total = round($subtotal + $iva, 2);

            $compra = Compra::query()->create([
                'numero_compra' => 'CMP-'.now()->format('YmdHis').'-'.strtoupper(substr((string) Str::uuid(), 0, 4)),
                'proveedor_id' => $proveedor->id,
                'proveedor_nombre' => $proveedor->nombre,
                'proveedor_empresa' => $proveedor->empresa,
                'subtotal' => $subtotal,
                'iva' => $iva,
                'total' => $total,
                'incluir_iva' => $incluirIva,
                'fecha' => $data['fecha'] ?? now(),
                'estado' => 'Pendiente',
                'created_by' => $actor->nombre,
                'items_snapshot' => $items,
            ]);

            $compra->items()->createMany($items);

            Gasto::query()->create([
                'nombre' => 'Compra '.$compra->numero_compra,
                'descripcion' => 'Gasto generado por la compra a '.$proveedor->nombre,
                'categoria' => 'Compras',
                'fecha' => $compra->fecha,
                'valor' => $total,
                'proveedor' => $proveedor->nombre,
                'proveedor_id' => $proveedor->id,
                'estado_pago' => 'Pendiente',
                'monto_pagado' => 0,
                'saldo_pendiente' => $total,
                'es_compra' => true,
                'compra_id' => $compra->id,
                'numero_compra' => $compra->numero_compra,
                'created_by' => $actor->nombre,
            ]);

            $proveedor->forceFill([
                'deuda' => round((float) $proveedor->deuda + $total, 2),
                'pedidos' => (int) $proveedor->pedidos + 1,
            ])->save();

            return $compra;
        });

        return response()->json([
            'data' => new JsonResource($compra->load(['items', 'gastos'])),
        ], 201);
    }

    public function aprobar(Request $request, Compra $compra): JsonResponse
    {
        $this->authorize('update', $compra);

        if ($compra->estado !== 'Pendiente') {
            abort(422, 'Solo se pueden aprobar compras pendientes.');
        }

        DB::transaction(function () use ($request, $compra): void {
            foreach ($compra->items()->get() as $item) {
                if ($item->producto_id) {
                    Producto::query()->whereKey($item->producto_id)->increment('stock', $item->cantidad);
                }
            }

            $compra->estado = 'Aprobada';
            $compra->aprobada_por = $request->user()->nombre;
            $compra->aprobada_fecha = now();
            $compra->save();
        });

        return response()->json(['message' => 'Compra aprobada e inventario actualizado.']);
    }

    public function rechazar(Request $request, Compra $compra): JsonResponse
    {
        $this->authorize('update', $compra);

        if ($compra->estado !== 'Pendiente') {
            abort(422, 'Solo se pueden rechazar compras pendientes.');
        }

        $motivo = trim((string) $request->input('motivo_rechazo', ''));

        if ($motivo === '') {
            abort(422, 'El motivo del rechazo es obligatorio.');
        }

        DB::transaction(function () use ($compra, $motivo, $request): void {
            $compra->estado = 'Rechazada';
            $compra->rechazado_por = $request->user()->nombre;
            $compra->rechazado_fecha = now();
            $compra->motivo_rechazo = $motivo;
            $compra->save();

            $proveedor = $compra->proveedor()->first();

            if ($proveedor) {
                $proveedor->forceFill([
                    'deuda' => round((float) $proveedor->deuda - (float) $compra->total, 2),
                    'pedidos' => max((int) $proveedor->pedidos - 1, 0),
                ])->save();
            }

            Gasto::query()
                ->where('compra_id', $compra->id)
                ->forceDelete();
        });

        return response()->json(['message' => 'Compra rechazada.']);
    }
}
