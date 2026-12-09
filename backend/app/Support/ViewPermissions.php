<?php

namespace App\Support;

class ViewPermissions
{
    /**
     * Rutas del frontend y si tienen acciones CRUD.
     *
     * @var array<string, bool>
     */
    public const APP_VIEWS = [
        '/dashboard' => false,
        '/dashboard/ventas' => true,
        '/dashboard/facturacion' => true,
        '/dashboard/liquidaciones' => true,
        '/dashboard/cargue' => false,
        '/dashboard/devoluciones' => true,
        '/dashboard/entregas' => true,
        '/dashboard/compras' => true,
        '/dashboard/gastos' => true,
        '/dashboard/inventario' => true,
        '/dashboard/clientes' => true,
        '/dashboard/proveedores-categorias' => true,
        '/dashboard/reportes' => false,
        '/dashboard/usuarios' => true,
        '/dashboard/configuracion' => false,
    ];

    /**
     * Permisos extra que existen aunque su vista no tenga CRUD en el
     * frontend (los recibe solo Administrador).
     *
     * @var list<string>
     */
    public const EXTRA_PERMISSIONS = [
        'dashboard.create',
        'dashboard.update',
        'dashboard.delete',
    ];

    public const CRUD_ACTIONS = ['create', 'read', 'update', 'delete'];

    /**
     * Convierte una lista de vistas (con sufijos :create, :update, :delete)
     * en los nombres de permisos Spatie equivalentes.
     *
     * @param  list<string>  $views
     * @return list<string>
     */
    public static function permissionsForViews(array $views): array
    {
        $permissions = [];

        foreach ($views as $view) {
            if (str_contains($view, ':')) {
                [$viewKey, $action] = explode(':', $view, 2);

                if (in_array($action, self::CRUD_ACTIONS, true)) {
                    $permissions[] = self::slug($viewKey).'.'.$action;
                }

                continue;
            }

            $permissions[] = self::slug($view);

            if (self::APP_VIEWS[$view] ?? false) {
                $permissions[] = self::slug($view).'.read';
            }
        }

        return array_values(array_unique($permissions));
    }

    public static function slug(string $view): string
    {
        $slug = trim(str_replace('/dashboard', '', $view), '/');

        return $slug === '' ? 'dashboard' : $slug;
    }
}
