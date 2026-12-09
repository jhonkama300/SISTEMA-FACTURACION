<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Configuracion;
use App\Models\LicenciaServidor;
use App\Support\SuperUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class LicenciaController extends Controller
{
    public function show(): JsonResponse
    {
        $licencia = LicenciaServidor::query()->first();

        return response()->json([
            'row' => $licencia?->toArray(),
        ]);
    }

    /**
     * Branding público (login): solo campos no sensibles.
     */
    public function configPublica(): JsonResponse
    {
        $config = Configuracion::query()->first();

        return response()->json([
            'data' => [
                'nombre' => $config?->nombre,
                'logo' => $config?->logo,
                'login_media_url' => $config?->login_media_url,
                'login_media_tipo' => $config?->login_media_tipo,
            ],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $actor = $request->user();

        if (! SuperUser::is($actor)) {
            abort(403, 'Solo el usuario soporte puede actualizar la licencia.');
        }

        $data = $request->validate([
            'estado' => ['sometimes', 'in:activo,bloqueado'],
            'motivo' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'mensaje_bloqueo' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'fecha_vencimiento' => ['sometimes', 'nullable', 'date'],
            'contacto_nombre' => ['sometimes', 'nullable', 'string', 'max:255'],
            'contacto_telefono' => ['sometimes', 'nullable', 'string', 'max:50'],
            'contacto_whatsapp' => ['sometimes', 'nullable', 'string', 'max:50'],
            'cuenta_bancolombia' => ['sometimes', 'nullable', 'string', 'max:100'],
            'cuenta_nequi' => ['sometimes', 'nullable', 'string', 'max:100'],
            'cuenta_daviplata' => ['sometimes', 'nullable', 'string', 'max:100'],
            'valor_mensual' => ['sometimes', 'nullable', 'numeric', 'min:0'],
            'referencia_pago' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $licencia = LicenciaServidor::query()->firstOrFail();
        $licencia->fill($data);
        $licencia->updated_by = $actor->id;
        $licencia->updated_at = now();
        $licencia->save();

        return response()->json(['ok' => true, 'row' => $licencia->fresh()?->toArray()]);
    }
}
