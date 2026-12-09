<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\LiquidacionGasto;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class LiquidacionGastoController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', LiquidacionGasto::class);

        $query = LiquidacionGasto::query();

        if ($request->filled('vendedor')) {
            $query->where('vendedor', (string) $request->input('vendedor'));
        }

        if ($request->filled('fecha_from')) {
            $query->where('fecha', '>=', $request->input('fecha_from'));
        }

        if ($request->filled('fecha_to')) {
            $query->where('fecha', '<=', $request->input('fecha_to'));
        }

        $perPage = min(max((int) $request->input('per_page', 50), 1), 100);

        return JsonResource::collection(
            $query->orderByDesc('fecha')->paginate($perPage)->withQueryString()
        );
    }

    public function upsert(Request $request): JsonResponse
    {
        $this->authorize('manage', [LiquidacionGasto::class, 'update']);

        $data = $request->validate([
            'vendedor' => ['required', 'string', 'max:255'],
            'fecha' => ['required', 'date'],
            'gastos_viaje' => ['nullable', 'numeric', 'min:0'],
            'descuento_salud' => ['nullable', 'numeric', 'min:0'],
            'descuento_vendedor' => ['nullable', 'numeric', 'min:0'],
            'efectivo_recibido' => ['nullable', 'numeric', 'min:0'],
        ]);

        $liquidacion = DB::transaction(function () use ($data): LiquidacionGasto {
            $fecha = Carbon::parse($data['fecha'])->startOfDay();

            return LiquidacionGasto::query()->updateOrCreate(
                [
                    'vendedor' => $data['vendedor'],
                    'fecha' => $fecha,
                ],
                collect($data)->except(['vendedor', 'fecha'])->all()
            );
        });

        return response()->json(['data' => new JsonResource($liquidacion)]);
    }
}
