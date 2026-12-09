<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Usuarios\StoreUsuarioRequest;
use App\Http\Requests\Usuarios\UpdateUsuarioRequest;
use App\Http\Resources\UsuarioResource;
use App\Models\Cliente;
use App\Models\Usuario;
use App\Support\SuperUser;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;

class UsuarioController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $this->authorize('viewAny', Usuario::class);

        $query = Usuario::query()->with('roles');

        if (! SuperUser::is($request->user())) {
            $query->where('identificacion', '!=', SuperUser::identificacion());
        }

        $term = trim((string) $request->input('q', ''));

        if ($term !== '') {
            $query->where(function (Builder $builder) use ($term): void {
                $like = '%'.$term.'%';

                $builder->where('identificacion', 'like', $like)
                    ->orWhere('nombre', 'like', $like)
                    ->orWhere('email', 'like', $like)
                    ->orWhere('telefono', 'like', $like);
            });
        }

        if ($request->filled('rol')) {
            $query->where('rol', (string) $request->input('rol'));
        }

        if ($request->filled('estado')) {
            $query->where('estado', (string) $request->input('estado'));
        }

        $perPage = min(max((int) $request->input('per_page', 20), 1), 100);

        return UsuarioResource::collection(
            $query->orderBy('nombre')->paginate($perPage)->withQueryString()
        );
    }

    public function show(Request $request, Usuario $usuario): UsuarioResource
    {
        $this->authorize('view', $usuario);
        $this->ensureCanManage($request->user(), $usuario);

        return new UsuarioResource($usuario->load('roles'));
    }

    public function store(StoreUsuarioRequest $request): JsonResponse
    {
        $this->authorize('create', Usuario::class);

        $data = $request->validated();

        $this->ensureIdentificationIsAllowed($request->user(), $data['identificacion']);

        $usuario = DB::transaction(function () use ($data): Usuario {
            $usuario = Usuario::query()->create([
                'identificacion' => $data['identificacion'],
                'nombre' => $data['nombre'],
                'email' => $data['email'],
                'telefono' => $data['telefono'] ?? null,
                'password' => $data['password'],
                'rol' => $data['rol'],
                'estado' => $data['estado'],
                'foto' => $data['foto'] ?? null,
            ]);

            $usuario->syncRoles([$data['rol']]);

            return $usuario;
        });

        return (new UsuarioResource($usuario->load('roles')))
            ->response()
            ->setStatusCode(201);
    }

    public function update(UpdateUsuarioRequest $request, Usuario $usuario): UsuarioResource
    {
        $this->authorize('update', $usuario);
        $this->ensureCanManage($request->user(), $usuario);

        $data = $request->validated();

        if (array_key_exists('identificacion', $data)) {
            $this->ensureIdentificationIsAllowed($request->user(), $data['identificacion'], $usuario);
        }

        unset($data['password']);

        $password = $request->validated('password');

        DB::transaction(function () use ($usuario, $data, $password): void {
            $previousName = $usuario->nombre;

            $usuario->fill($data);

            if ($password !== null && $password !== '') {
                $usuario->password = $password;
            }

            $usuario->save();

            if (array_key_exists('rol', $data)) {
                $usuario->syncRoles([$data['rol']]);
            }

            if (array_key_exists('nombre', $data) && $data['nombre'] !== $previousName) {
                Cliente::query()
                    ->where('vendedor_id', $usuario->id)
                    ->update(['vendedor' => $data['nombre']]);
            }
        });

        return new UsuarioResource($usuario->load('roles')->refresh());
    }

    public function destroy(Request $request, Usuario $usuario): JsonResponse
    {
        $this->authorize('delete', $usuario);

        if ($request->user()->is($usuario)) {
            abort(422, 'No puedes eliminar tu propio usuario.');
        }

        if (SuperUser::is($usuario)) {
            abort(422, 'El usuario soporte no puede eliminarse.');
        }

        $this->ensureCanManage($request->user(), $usuario);

        $usuario->delete();

        return response()->json(['message' => 'Usuario eliminado.']);
    }

    public function restore(Request $request, string $id): UsuarioResource
    {
        $usuario = Usuario::withTrashed()->findOrFail($id);

        $this->authorize('restore', $usuario);
        $this->ensureCanManage($request->user(), $usuario);

        $usuario->restore();

        return new UsuarioResource($usuario->load('roles'));
    }

    private function ensureCanManage(Usuario $actor, Usuario $target): void
    {
        if (SuperUser::is($target) && ! SuperUser::is($actor)) {
            abort(403, 'No puedes administrar al usuario soporte.');
        }
    }

    private function ensureIdentificationIsAllowed(Usuario $actor, string $identificacion, ?Usuario $target = null): void
    {
        if (! SuperUser::isIdentificacion($identificacion)) {
            return;
        }

        if ($target !== null && SuperUser::is($target)) {
            return;
        }

        abort(422, 'La identificación está reservada para el usuario soporte.');
    }
}
