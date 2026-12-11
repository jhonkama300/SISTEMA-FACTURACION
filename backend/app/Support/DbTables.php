<?php

namespace App\Support;

class DbTables
{
    /**
     * Tablas expuestas por el adaptador /api/v1/db.
     * module = slug de permisos; renames = columna antigua (frontend) → nueva (MySQL).
     * read_all = lectura permitida a cualquier usuario autenticado.
     * read_grants = módulos alternativos que habilitan la lectura (ej: el POS
     *               de ventas necesita buscar productos).
     * grants = módulos alternativos que habilitan la misma acción CRUD
     *          (ej: el rol de entregas puede crear devoluciones).
     *
     * @var array<string, array{module: string, renames: array<string, string>, read_all?: bool, read_grants?: list<string>}>
     */
    public const TABLES = [
        'usuarios' => [
            'module' => 'usuarios',
            'renames' => ['auth_user_id' => 'legacy_auth_user_id'],
            'read_all' => true,
        ],
        'roles' => [
            'module' => 'usuarios',
            'renames' => [],
            'read_all' => true,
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
            'read_grants' => ['inventario', 'ventas', 'compras'],
        ],
        'ventas' => [
            'module' => 'ventas',
            'renames' => ['items' => 'items_snapshot'],
            'read_grants' => ['ventas', 'facturacion', 'entregas', 'devoluciones'],
        ],
        'facturas' => [
            'module' => 'facturacion',
            'renames' => ['productos' => 'productos_snapshot'],
            'read_grants' => ['facturacion', 'ventas', 'entregas', 'devoluciones'],
            'grants' => ['ventas'],
        ],
        'entregas' => [
            'module' => 'entregas',
            'renames' => ['productos' => 'productos_snapshot'],
            'read_grants' => ['entregas', 'ventas', 'facturacion', 'devoluciones'],
            'grants' => ['ventas'],
        ],
        'devoluciones' => [
            'module' => 'devoluciones',
            'renames' => ['productos' => 'productos_snapshot'],
            'read_grants' => ['devoluciones', 'ventas', 'facturacion', 'entregas'],
            'grants' => ['entregas', 'ventas', 'facturacion'],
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
            'read_all' => true,
            'write_all' => true,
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
