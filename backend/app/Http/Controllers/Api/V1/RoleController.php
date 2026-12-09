<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Roles\StoreRoleRequest;
use App\Http\Requests\Roles\UpdateRoleRequest;
use App\Models\Role;
use App\Models\Usuario;
use App\Support\ViewPermissions;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Permission;

class RoleController extends Controller
{
    private const SYSTEM_ROLES = ['Administrador', 'Vendedor', 'Distribuidor'];

    public function index(): JsonResponse
    {
        $this->authorize('viewAny', Usuario::class);

        $roles = Role::query()
            ->selectRaw(
                'roles.*, (select count(*) from model_has_roles mhr where mhr.role_id = roles.id and mhr.model_type = ?) as users_count',
                [Usuario::class]
            )
            ->orderBy('name')
            ->get()
            ->map(fn (Role $role): array => [
                'id' => $role->id,
                'name' => $role->name,
                'description' => $role->description,
                'allowed_views' => $role->allowed_views ?? [],
                'users_count' => $role->users_count,
                'system' => in_array($role->name, self::SYSTEM_ROLES, true),
            ]);

        return response()->json(['data' => $roles]);
    }

    public function store(StoreRoleRequest $request): JsonResponse
    {
        $this->authorize('manageRoles', [Usuario::class, 'create']);

        $data = $request->validated();

        $views = $data['allowed_views'] ?? ['/dashboard', '/dashboard:create', '/dashboard:update', '/dashboard:delete'];

        $role = DB::transaction(function () use ($data, $views): Role {
            $role = Role::query()->create([
                'name' => $data['name'],
                'guard_name' => 'web',
                'description' => $data['description'] ?? '',
                'allowed_views' => array_values($views),
            ]);

            $role->syncPermissions($this->permissionsForViews($role->allowed_views));

            return $role;
        });

        return response()->json(['data' => $this->present($role)], 201);
    }

    public function update(UpdateRoleRequest $request, Role $role): JsonResponse
    {
        $this->authorize('manageRoles', [Usuario::class, 'update']);

        if ($role->name === 'Administrador') {
            abort(403, 'El rol Administrador no puede modificarse.');
        }

        if (in_array($role->name, self::SYSTEM_ROLES, true)
            && $request->has('name')
            && $request->input('name') !== $role->name) {
            abort(422, 'Los roles del sistema no pueden renombrarse.');
        }

        $data = $request->validated();

        DB::transaction(function () use ($role, $data): void {
            $previousName = $role->name;

            $role->fill([
                'name' => $data['name'] ?? $role->name,
                'description' => array_key_exists('description', $data)
                    ? (string) ($data['description'] ?? '')
                    : $role->description,
            ])->save();

            if (array_key_exists('allowed_views', $data)) {
                $role->forceFill(['allowed_views' => array_values($data['allowed_views'])])->save();
                $role->syncPermissions($this->permissionsForViews($role->allowed_views));
            }

            if ($role->name !== $previousName) {
                Usuario::query()
                    ->where('rol', $previousName)
                    ->update(['rol' => $role->name]);
            }
        });

        return response()->json(['data' => $this->present($role->refresh())]);
    }

    public function destroy(Role $role): JsonResponse
    {
        $this->authorize('manageRoles', [Usuario::class, 'delete']);

        if (in_array($role->name, self::SYSTEM_ROLES, true)) {
            abort(422, 'Los roles del sistema no pueden eliminarse.');
        }

        if ($role->users()->exists()) {
            abort(422, 'El rol tiene usuarios asignados.');
        }

        $role->delete();

        return response()->json(['message' => 'Rol eliminado.']);
    }

    /**
     * @param  list<string>  $views
     * @return list<string>
     */
    private function permissionsForViews(array $views): array
    {
        $permissions = ViewPermissions::permissionsForViews($views);

        foreach ($permissions as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        return $permissions;
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Role $role): array
    {
        return [
            'id' => $role->id,
            'name' => $role->name,
            'description' => $role->description,
            'allowed_views' => $role->allowed_views ?? [],
            'system' => in_array($role->name, self::SYSTEM_ROLES, true),
        ];
    }
}
