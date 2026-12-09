<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Gastos\GastoComprobanteRequest;
use App\Http\Requests\Gastos\GastoPagoRequest;
use App\Http\Requests\Gastos\GastoStoreRequest;
use App\Models\Gasto;
use App\Models\Proveedor;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class GastoController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Gasto::class);

        $query = Gasto::query();

        $term = trim((string) $request->input('q', ''));

        if ($term !== '') {
            $like = '%'.$term.'%';

            $query->where(function (Builder $builder) use ($like): void {
                $builder->where('nombre', 'like', $like)
                    ->orWhere('proveedor', 'like', $like)
                    ->orWhere('categoria', 'like', $like);
            });
        }

        foreach (['proveedor_id', 'estado_pago'] as $param) {
            if ($request->filled($param)) {
                $query->where($param, (string) $request->input($param));
            }
        }

        if ($request->has('es_compra')) {
            $query->where('es_compra', $request->boolean('es_compra'));
        }

        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        return JsonResource::collection(
            $query->orderByDesc('fecha')->paginate($perPage)->withQueryString()
        );
    }

    public function show(Gasto $gasto): JsonResource
    {
        $this->authorize('view', $gasto);

        return new JsonResource($gasto->load(['pagos', 'comprobantes']));
    }

    public function store(GastoStoreRequest $request): JsonResponse
    {
        $this->authorize('create', Gasto::class);

        $data = $request->validated();
        $actor = $request->user();

        $gasto = DB::transaction(function () use ($data, $actor): Gasto {
            $gasto = Gasto::query()->create([
                'nombre' => $data['nombre'],
                'descripcion' => $data['descripcion'] ?? null,
                'categoria' => $data['categoria'] ?? null,
                'fecha' => $data['fecha'] ?? now(),
                'valor' => round((float) $data['valor'], 2),
                'proveedor_id' => $data['proveedor_id'] ?? null,
                'proveedor' => isset($data['proveedor_id'])
                    ? Proveedor::query()->whereKey($data['proveedor_id'])->value('nombre')
                    : null,
                'numero_comprobante' => $data['numero_comprobante'] ?? null,
                'estado_pago' => 'Pendiente',
                'monto_pagado' => 0,
                'saldo_pendiente' => round((float) $data['valor'], 2),
                'es_compra' => false,
                'created_by' => $actor->nombre,
            ]);

            if (! empty($data['proveedor_id'])) {
                Proveedor::query()
                    ->whereKey($data['proveedor_id'])
                    ->increment('deuda', (float) $data['valor']);
            }

            return $gasto;
        });

        return response()->json(['data' => new JsonResource($gasto)], 201);
    }

    public function update(Request $request, Gasto $gasto): JsonResponse
    {
        $this->authorize('update', $gasto);

        $data = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:255'],
            'descripcion' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'categoria' => ['sometimes', 'nullable', 'string', 'max:255'],
            'fecha' => ['sometimes', 'date'],
            'numero_comprobante' => ['sometimes', 'nullable', 'string', 'max:100'],
        ]);

        $gasto->fill($data)->save();

        return response()->json(['data' => new JsonResource($gasto)]);
    }

    public function destroy(Gasto $gasto): JsonResponse
    {
        $this->authorize('delete', $gasto);

        DB::transaction(function () use ($gasto): void {
            if ($gasto->proveedor_id) {
                Proveedor::query()
                    ->whereKey($gasto->proveedor_id)
                    ->decrement('deuda', (float) $gasto->saldo_pendiente);
            }

            $gasto->delete();
        });

        return response()->json(['message' => 'Gasto eliminado.']);
    }

    public function storePago(GastoPagoRequest $request, Gasto $gasto): JsonResponse
    {
        $this->authorize('update', $gasto);

        $data = $request->validated();
        $actor = $request->user();

        $gasto = DB::transaction(function () use ($gasto, $data, $actor): Gasto {
            $saldo = round((float) $gasto->saldo_pendiente, 2);
            $monto = round((float) $data['monto'], 2);

            if ($monto > $saldo + 0.001) {
                abort(422, "El pago excede el saldo pendiente: {$saldo}.");
            }

            $gasto->pagos()->create([
                'fecha' => $data['fecha'] ?? now(),
                'monto' => $monto,
                'nota' => $data['nota'] ?? null,
                'usuario' => $actor->nombre,
                'usuario_id' => $actor->id,
            ]);

            $pagado = round((float) $gasto->monto_pagado + $monto, 2);
            $nuevoSaldo = round((float) $gasto->saldo_pendiente - $monto, 2);

            $gasto->forceFill([
                'monto_pagado' => $pagado,
                'saldo_pendiente' => $nuevoSaldo,
                'estado_pago' => $nuevoSaldo <= 0.001 ? 'Pagado' : 'Parcial',
                'historial_pagos_snapshot' => $gasto->pagos()
                    ->orderBy('fecha')
                    ->get()
                    ->map(fn ($pago): array => [
                        'fecha' => $pago->fecha?->toIso8601String(),
                        'monto' => (float) $pago->monto,
                        'nota' => $pago->nota,
                        'usuario' => $pago->usuario,
                    ])->all(),
            ])->save();

            if ($gasto->proveedor_id) {
                Proveedor::query()->whereKey($gasto->proveedor_id)->decrement('deuda', $monto);
            }

            return $gasto;
        });

        return response()->json(['message' => 'Pago registrado.', 'data' => new JsonResource($gasto->load('pagos'))], 201);
    }

    public function storeComprobante(GastoComprobanteRequest $request, Gasto $gasto): JsonResponse
    {
        $this->authorize('update', $gasto);

        $url = $request->input('url');
        $key = $request->input('storage_key');
        $tipo = $request->input('tipo');
        $nombre = $request->input('nombre');
        $tamanio = 0;

        if ($request->hasFile('file')) {
            $archivo = $request->file('file');
            $diskName = config('filesystems.uploads_disk', 'public');
            $storage = Storage::disk($diskName);

            $key = $archivo->storeAs(
                'comprobantes-pago',
                now()->format('YmdHis').'-'.Str::random(8).'.'.strtolower($archivo->getClientOriginalExtension() ?: 'pdf'),
                $diskName
            );

            $url = $storage->url($key);
            $tipo = $tipo ?? $archivo->getClientMimeType();
            $nombre = $nombre ?? $archivo->getClientOriginalName();
            $tamanio = $archivo->getSize();
        }

        $comprobante = $gasto->comprobantes()->create([
            'nombre' => $nombre,
            'url' => $url,
            'storage_key' => $key,
            'tipo' => $tipo,
            'tamanio' => $tamanio,
        ]);

        return response()->json(['data' => new JsonResource($comprobante)], 201);
    }
}
