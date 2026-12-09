<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Notificacion;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Resources\Json\JsonResource;

class NotificacionController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $query = Notificacion::query()
            ->where(function ($builder) use ($request): void {
                $builder->whereNull('usuario_id')
                    ->orWhere('usuario_id', $request->user()->id);
            })
            ->orderByDesc('created_at');

        if ($request->filled('no_leidas')) {
            $query->where('leida', false);
        }

        $perPage = min(max((int) $request->input('per_page', 25), 1), 100);

        return JsonResource::collection($query->paginate($perPage)->withQueryString());
    }

    public function store(Request $request): JsonResponse
    {
        $this->authorize('create', Notificacion::class);

        $data = $request->validate([
            'titulo' => ['required', 'string', 'max:255'],
            'mensaje' => ['required', 'string', 'max:2000'],
            'tipo' => ['nullable', 'string', 'max:50'],
            'usuario_id' => ['nullable', 'string', 'exists:usuarios,id'],
            'link' => ['nullable', 'string', 'max:1024'],
        ]);

        $data['usuario_id'] = $data['usuario_id'] ?? $request->user()->id;

        $notificacion = Notificacion::query()->create($data);

        return response()->json(['data' => new JsonResource($notificacion)], 201);
    }

    public function markRead(Request $request, Notificacion $notificacion): JsonResponse
    {
        if ($notificacion->usuario_id && $notificacion->usuario_id !== $request->user()->id) {
            abort(403, 'No puedes marcar esta notificación.');
        }

        $notificacion->forceFill(['leida' => true])->save();

        return response()->json(['message' => 'Notificación marcada como leída.']);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        Notificacion::query()
            ->where('usuario_id', $request->user()->id)
            ->where('leida', false)
            ->update(['leida' => true]);

        return response()->json(['message' => 'Notificaciones marcadas como leídas.']);
    }
}
