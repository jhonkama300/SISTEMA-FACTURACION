<?php

namespace Database\Seeders;

use App\Models\Role;
use App\Support\ViewPermissions;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\PermissionRegistrar;

class RolePermissionSeeder extends Seeder
{
    public const ROLES = [
        'Administrador' => [
            'description' => 'Acceso total',
            'views' => [
                '/dashboard',
                '/dashboard/ventas',
                '/dashboard/facturacion',
                '/dashboard/devoluciones',
                '/dashboard/entregas',
                '/dashboard/compras',
                '/dashboard/gastos',
                '/dashboard/inventario',
                '/dashboard/clientes',
                '/dashboard/proveedores-categorias',
                '/dashboard/reportes',
                '/dashboard/usuarios',
                '/dashboard/configuracion',
            ],
        ],
        'Auxiliar Administrativo' => [
            'description' => 'Auxiliar Administrativo',
            'views' => [
                '/dashboard',
                '/dashboard/ventas', '/dashboard/ventas:create', '/dashboard/ventas:update', '/dashboard/ventas:delete',
                '/dashboard/facturacion', '/dashboard/facturacion:create', '/dashboard/facturacion:update', '/dashboard/facturacion:delete',
                '/dashboard/cargue',
                '/dashboard/devoluciones', '/dashboard/devoluciones:create', '/dashboard/devoluciones:update', '/dashboard/devoluciones:delete',
                '/dashboard/entregas', '/dashboard/entregas:create', '/dashboard/entregas:update', '/dashboard/entregas:delete',
                '/dashboard/compras', '/dashboard/compras:create', '/dashboard/compras:update', '/dashboard/compras:delete',
                '/dashboard/inventario', '/dashboard/inventario:create', '/dashboard/inventario:update', '/dashboard/inventario:delete',
                '/dashboard/clientes', '/dashboard/clientes:create', '/dashboard/clientes:update', '/dashboard/clientes:delete',
                '/dashboard/proveedores-categorias', '/dashboard/proveedores-categorias:create', '/dashboard/proveedores-categorias:update', '/dashboard/proveedores-categorias:delete',
            ],
        ],
        'Distribuidor' => [
            'description' => 'Distribuidor de entregas',
            'views' => [
                '/dashboard',
                '/dashboard/entregas', '/dashboard/entregas:create', '/dashboard/entregas:update',
            ],
        ],
        'Vendedor' => [
            'description' => 'Vendedor de productos',
            'views' => [
                '/dashboard',
                '/dashboard/ventas', '/dashboard/ventas:create',
                '/dashboard/clientes', '/dashboard/clientes:create', '/dashboard/clientes:update', '/dashboard/clientes:delete',
            ],
        ],
        'ZZROLE' => [
            'description' => '',
            'views' => [],
        ],
    ];

    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (ViewPermissions::APP_VIEWS as $view => $hasCrud) {
            Permission::findOrCreate(ViewPermissions::slug($view), 'web');

            if ($hasCrud) {
                foreach (ViewPermissions::CRUD_ACTIONS as $action) {
                    Permission::findOrCreate(ViewPermissions::slug($view).'.'.$action, 'web');
                }
            }
        }

        foreach (ViewPermissions::EXTRA_PERMISSIONS as $permission) {
            Permission::findOrCreate($permission, 'web');
        }

        foreach (self::ROLES as $name => $config) {
            $role = Role::firstOrCreate(
                ['name' => $name, 'guard_name' => 'web'],
                [
                    'description' => $config['description'],
                    'allowed_views' => $config['views'],
                ]
            );

            $role->forceFill([
                'description' => $config['description'],
                'allowed_views' => $config['views'],
            ])->save();

            $permissions = $name === 'Administrador'
                ? Permission::query()->pluck('name')->all()
                : ViewPermissions::permissionsForViews($config['views']);

            $role->syncPermissions($permissions);
        }
    }
}
