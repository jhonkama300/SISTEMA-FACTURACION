<?php

namespace App\Support;

class DbTables
{
    /**
     * Tablas expuestas por el adaptador /api/v1/db.
     * module = slug de permisos; renames = columna antigua (frontend) → nueva (MySQL).
     *
     * @var array<string, array{module: string, renames: array<string, string>}>
     */
    public const TABLES = [
        'usuarios' => [
            'module' => 'usuarios',
            'renames' => ['auth_user_id' => 'legacy_auth_user_id'],
        ],
        'roles' => [
            'module' => 'usuarios',
            'renames' => [],
        ],
        'categorias' => [
            'module' => 'proveedores-categorias',
            'renames' => [],
        ],
        'proveedores' => [
            'module' => 'proveedores-categorias',
            'renames' => [],
        ],
        'clientes' => [
            'module' => 'clientes',
            'renames' => [],
        ],
        'productos' => [
            'module' => 'inventario',
            'renames' => [],
        ],
        'ventas' => [
            'module' => 'ventas',
            'renames' => ['items' => 'items_snapshot'],
        ],
        'facturas' => [
            'module' => 'facturacion',
            'renames' => ['productos' => 'productos_snapshot'],
        ],
        'entregas' => [
            'module' => 'entregas',
            'renames' => ['productos' => 'productos_snapshot'],
        ],
        'devoluciones' => [
            'module' => 'devoluciones',
            'renames' => ['productos' => 'productos_snapshot'],
        ],
        'compras' => [
            'module' => 'compras',
            'renames' => ['items' => 'items_snapshot'],
        ],
        'gastos' => [
            'module' => 'gastos',
            'renames' => ['historial_pagos' => 'historial_pagos_snapshot'],
        ],
        'liquidaciones_gastos' => [
            'module' => 'liquidaciones',
            'renames' => [],
        ],
        'notificaciones' => [
            'module' => 'dashboard',
            'renames' => [],
        ],
        'configuracion' => [
            'module' => 'configuracion',
            'renames' => [],
        ],
        'licencia_servidor' => [
            'module' => 'configuracion',
            'renames' => [],
        ],
    ];

    /**
     * Columnas nunca expuestas por el adaptador.
     *
     * @var list<string>
     */
    public const HIDDEN_COLUMNS = ['password', 'remember_token'];

    public static function config(string $table): ?array
    {
        return self::TABLES[$table] ?? null;
    }
}
