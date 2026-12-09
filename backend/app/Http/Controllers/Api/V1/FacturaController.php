<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Facturas\FacturaAbonoRequest;
use App\Models\Factura;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class FacturaController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Factura::class);

        $query = Factura::query();

        $term = trim((string) $request->input('q', ''));

        if ($term !== '') {
            $like = '%'.$term.'%';

            $query->where(function (Builder $builder) use ($like): void {
                $builder->where('no_factura', 'like', $like)
                    ->orWhere('nombre_cliente', 'like', $like)
                    ->orWhere('vendedor', 'like', $like);
            });
        }

        foreach (['cliente_id', 'estado', 'tipo'] as $param) {
            if ($request->filled($param)) {
                $query->where($param, (string) $request->input($param));
            }
        }

        if ($request->boolean('anulada')) {
            $query->where('anulada', true);
        }

        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        return JsonResource::collection(
            $query->orderByDesc('fecha')->paginate($perPage)->withQueryString()
        );
    }

    public function show(Factura $factura): JsonResource
    {
        $this->authorize('view', $factura);

        return new JsonResource($factura->load(['items', 'abonos', 'venta']));
    }

    public function storeAbono(FacturaAbonoRequest $request, Factura $factura): JsonResponse
    {
        $this->authorize('update', $factura);

        if ($factura->anulada) {
            abort(422, 'La factura está anulada.');
        }

        $data = $request->validated();
        $actor = $request->user();

        $abono = DB::transaction(function () use ($factura, $data, $actor): float {
            $saldo = round((float) $factura->total - (float) $factura->abono, 2);

            if (round((float) $data['monto'], 2) > $saldo + 0.001) {
                abort(422, "El abono excede el saldo de la factura. Saldo disponible: {$saldo}.");
            }

            $factura->abonos()->create([
                'fecha' => $data['fecha'] ?? now(),
                'monto' => round((float) $data['monto'], 2),
                'metodo_pago' => $data['metodo_pago'] ?? 'Efectivo',
                'referencia' => $data['referencia'] ?? null,
                'nota' => $data['nota'] ?? null,
                'usuario' => $actor->nombre,
                'usuario_id' => $actor->id,
            ]);

            $nuevoAbono = round((float) $factura->abono + (float) $data['monto'], 2);

            $factura->forceFill([
                'abono' => $nuevoAbono,
                'estado' => $nuevoAbono >= (float) $factura->total ? 'Pagada' : 'Pendiente',
            ])->save();

            return $nuevoAbono;
        });

        $factura->refresh();

        return response()->json([
            'message' => 'Abono registrado.',
            'data' => new JsonResource($factura->load(['abonos'])),
            'abono' => $abono,
        ], 201);
    }

    public function pdf(Factura $factura): Response
    {
        $this->authorize('view', $factura);

        $factura->load(['items']);

        return Pdf::loadView('facturas.pdf', ['factura' => $factura])
            ->setPaper('letter')
            ->stream($factura->no_factura.'.pdf');
    }
}
