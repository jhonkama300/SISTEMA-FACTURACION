<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Ventas\VentaStoreRequest;
use App\Models\Venta;
use App\Services\VentaService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;

class VentaController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Venta::class);

        $query = Venta::query();

        $term = trim((string) $request->input('q', ''));

        if ($term !== '') {
            $like = '%'.$term.'%';

            $query->where(function (Builder $builder) use ($like): void {
                $builder->where('no_factura', 'like', $like)
                    ->orWhere('cliente_nombre', 'like', $like)
                    ->orWhere('vendedor', 'like', $like);
            });
        }

        foreach (['cliente_id', 'vendedor_id', 'estado'] as $param) {
            if ($request->filled($param)) {
                $query->where($param, (string) $request->input($param));
            }
        }

        if ($request->filled('fecha_from')) {
            $query->where('fecha', '>=', $request->input('fecha_from'));
        }

        if ($request->filled('fecha_to')) {
            $query->where('fecha', '<=', $request->input('fecha_to'));
        }

        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        return JsonResource::collection(
            $query->orderByDesc('fecha')->paginate($perPage)->withQueryString()
        );
    }

    public function show(Venta $venta): JsonResource
    {
        $this->authorize('view', $venta);

        return new JsonResource($venta->load(['items', 'factura']));
    }

    public function store(VentaStoreRequest $request): JsonResponse
    {
        $this->authorize('create', Venta::class);

        [$venta] = VentaService::create($request->validated(), $request->user());

        return (new JsonResource($venta))
            ->response()
            ->setStatusCode(201);
    }

    public function destroy(Request $request, Venta $venta): JsonResponse
    {
        $this->authorize('delete', $venta);

        if ($venta->estado === 'anulada') {
            abort(422, 'La venta ya está anulada.');
        }

        VentaService::cancelar($venta, (string) $request->input('motivo', ''), $request->user());

        return response()->json(['message' => 'Venta anulada.']);
    }
}
