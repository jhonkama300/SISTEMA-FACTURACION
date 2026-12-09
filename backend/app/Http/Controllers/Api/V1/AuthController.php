<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\UpdatePasswordRequest;
use App\Http\Resources\UsuarioResource;
use App\Models\Cliente;
use App\Models\Role;
use App\Models\Usuario;
use App\Support\SuperUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Spatie\Permission\Models\Permission;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $data = $request->validated();

        $usuario = Usuario::query()
            ->where('identificacion', $data['identificacion'])
            ->first();

        if (! $usuario || ! $usuario->password || ! Hash::check($data['password'], $usuario->password)) {
            return response()->json(['message' => 'Credenciales inválidas.'], 401);
        }

        if ($usuario->estado !== 'Activo') {
            return response()->json([
                'message' => 'Usuario inactivo. Contacte al administrador.',
            ], 403);
        }

        if (Hash::needsRehash($usuario->password)) {
            $usuario->forceFill(['password' => $data['password']])->save();
        }

        $usuario->forceFill(['ultimo_acceso' => now()->toIso8601String()])->save();

        $token = $usuario->createToken($data['device_name'] ?? 'api')->plainTextToken;

        return response()->json(array_merge([
            'token' => $token,
            'token_type' => 'Bearer',
        ], $this->profile($usuario)));
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($this->profile($request->user()));
    }

    /**
     * Actualiza el propio perfil sin requerir permiso de usuarios:
     * solo nombre, teléfono y foto.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $usuario = $request->user();

        $data = $request->validate([
            'nombre' => ['sometimes', 'required', 'string', 'max:255'],
            'telefono' => ['sometimes', 'nullable', 'string', 'max:50', 'regex:/^\d*$/'],
            'foto' => ['sometimes', 'nullable', 'string', 'max:4096'],
        ]);

        $usuario->fill($data)->save();

        if (array_key_exists('nombre', $data) && $data['nombre'] !== $usuario->getOriginal('nombre')) {
            Cliente::query()
                ->where('vendedor_id', $usuario->id)
                ->update(['vendedor' => $data['nombre']]);
        }

        return response()->json([
            'message' => 'Perfil actualizado.',
            'user' => UsuarioResource::make($usuario->refresh())->resolve(),
        ]);
    }

    public function updatePassword(UpdatePasswordRequest $request): JsonResponse
    {
        $usuario = $request->user();

        $usuario->forceFill([
            'password' => (string) $request->validated('password'),
        ])->save();

        $currentToken = $usuario->currentAccessToken();

        if ($currentToken instanceof PersonalAccessToken) {
            $usuario->tokens()->whereKeyNot($currentToken->getKey())->delete();
        }

        return response()->json(['message' => 'Contraseña actualizada.']);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();

        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return response()->json(['message' => 'Sesión cerrada.']);
    }

    /**
     * @return array<string, mixed>
     */
    private function profile(Usuario $usuario): array
    {
        $usuario->loadMissing(['roles', 'permissions']);

        $isSuperUser = SuperUser::is($usuario);

        $role = $usuario->roles->firstWhere('name', $usuario->rol)
            ?? $usuario->roles->first()
            ?? Role::query()->where('name', $usuario->rol)->where('guard_name', 'web')->first();

        $allowedViews = $role?->allowed_views ?? [];

        if ($isSuperUser && $allowedViews === []) {
            $allowedViews = Role::query()
                ->where('name', 'Administrador')
                ->where('guard_name', 'web')
                ->first()?->allowed_views ?? [];
        }

        $permissions = $isSuperUser
            ? Permission::query()->orderBy('name')->pluck('name')->all()
            : $usuario->getAllPermissions()->pluck('name')->sort()->values()->all();

        return [
            'user' => UsuarioResource::make($usuario)->resolve(),
            'roles' => $usuario->getRoleNames()->values()->all(),
            'permissions' => $permissions,
            'allowed_views' => array_values($allowedViews),
            'is_super_user' => $isSuperUser,
        ];
    }
}
