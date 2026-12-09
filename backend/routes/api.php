<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\CategoriaController;
use App\Http\Controllers\Api\V1\ClienteController;
use App\Http\Controllers\Api\V1\CompraController;
use App\Http\Controllers\Api\V1\DbController;
use App\Http\Controllers\Api\V1\DevolucionController;
use App\Http\Controllers\Api\V1\FacturaController;
use App\Http\Controllers\Api\V1\GastoController;
use App\Http\Controllers\Api\V1\LicenciaController;
use App\Http\Controllers\Api\V1\LiquidacionGastoController;
use App\Http\Controllers\Api\V1\NotificacionController;
use App\Http\Controllers\Api\V1\ProductoController;
use App\Http\Controllers\Api\V1\ProveedorController;
use App\Http\Controllers\Api\V1\ReporteController;
use App\Http\Controllers\Api\V1\RoleController;
use App\Http\Controllers\Api\V1\RpcController;
use App\Http\Controllers\Api\V1\StorageController;
use App\Http\Controllers\Api\V1\UsuarioController;
use App\Http\Controllers\Api\V1\VentaController;
use Illuminate\Support\Facades\Route;

// Archivos de buckets públicos: sin autenticación (los <img> no pueden enviar token)
Route::prefix('v1/storage-public')->group(function () {
    Route::get('/{bucket}/{path}', [StorageController::class, 'publicShow'])
        ->where('path', '.*');
});

// Branding del login: sin autenticación (solo campos públicos)
Route::get('v1/config-public', [LicenciaController::class, 'configPublica']);

Route::prefix('v1')->group(function () {
    Route::get('/health', fn () => [
        'status' => 'ok',
        'app' => config('app.name'),
        'time' => now()->toIso8601String(),
    ]);

    Route::post('/auth/login', [AuthController::class, 'login'])
        ->middleware('throttle:10,1');

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::patch('/auth/profile', [AuthController::class, 'updateProfile']);
        Route::put('/auth/password', [AuthController::class, 'updatePassword']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);

        Route::prefix('usuarios')->group(function () {
            Route::get('/', [UsuarioController::class, 'index'])
                ->middleware('module:usuarios,read');
            Route::post('/', [UsuarioController::class, 'store'])
                ->middleware('module:usuarios,create');
            Route::get('/{usuario}', [UsuarioController::class, 'show'])
                ->middleware('module:usuarios,read');
            Route::put('/{usuario}', [UsuarioController::class, 'update'])
                ->middleware('module:usuarios,update');
            Route::patch('/{usuario}', [UsuarioController::class, 'update'])
                ->middleware('module:usuarios,update');
            Route::delete('/{usuario}', [UsuarioController::class, 'destroy'])
                ->middleware('module:usuarios,delete');
            Route::post('/{id}/restore', [UsuarioController::class, 'restore'])
                ->middleware('module:usuarios,update');
        });

        Route::prefix('clientes')->group(function () {
            Route::get('/', [ClienteController::class, 'index'])->middleware('module:clientes,read');
            Route::post('/', [ClienteController::class, 'store'])->middleware('module:clientes,create');
            Route::get('/{cliente}', [ClienteController::class, 'show'])->middleware('module:clientes,read');
            Route::put('/{cliente}', [ClienteController::class, 'update'])->middleware('module:clientes,update');
            Route::patch('/{cliente}', [ClienteController::class, 'update'])->middleware('module:clientes,update');
            Route::delete('/{cliente}', [ClienteController::class, 'destroy'])->middleware('module:clientes,delete');
        });

        Route::prefix('categorias')->group(function () {
            Route::get('/', [CategoriaController::class, 'index'])->middleware('module:proveedores-categorias,read');
            Route::post('/', [CategoriaController::class, 'store'])->middleware('module:proveedores-categorias,create');
            Route::get('/{categoria}', [CategoriaController::class, 'show'])->middleware('module:proveedores-categorias,read');
            Route::put('/{categoria}', [CategoriaController::class, 'update'])->middleware('module:proveedores-categorias,update');
            Route::patch('/{categoria}', [CategoriaController::class, 'update'])->middleware('module:proveedores-categorias,update');
            Route::delete('/{categoria}', [CategoriaController::class, 'destroy'])->middleware('module:proveedores-categorias,delete');
        });

        Route::prefix('proveedores')->group(function () {
            Route::get('/', [ProveedorController::class, 'index'])->middleware('module:proveedores-categorias,read');
            Route::post('/', [ProveedorController::class, 'store'])->middleware('module:proveedores-categorias,create');
            Route::get('/{proveedor}', [ProveedorController::class, 'show'])->middleware('module:proveedores-categorias,read');
            Route::put('/{proveedor}', [ProveedorController::class, 'update'])->middleware('module:proveedores-categorias,update');
            Route::patch('/{proveedor}', [ProveedorController::class, 'update'])->middleware('module:proveedores-categorias,update');
            Route::delete('/{proveedor}', [ProveedorController::class, 'destroy'])->middleware('module:proveedores-categorias,delete');
        });

        Route::prefix('productos')->group(function () {
            Route::get('/', [ProductoController::class, 'index'])->middleware('module:inventario,read');
            Route::post('/', [ProductoController::class, 'store'])->middleware('module:inventario,create');
            Route::get('/{producto}', [ProductoController::class, 'show'])->middleware('module:inventario,read');
            Route::put('/{producto}', [ProductoController::class, 'update'])->middleware('module:inventario,update');
            Route::patch('/{producto}', [ProductoController::class, 'update'])->middleware('module:inventario,update');
            Route::delete('/{producto}', [ProductoController::class, 'destroy'])->middleware('module:inventario,delete');
        });

        Route::prefix('roles')->group(function () {
            Route::get('/', [RoleController::class, 'index'])->middleware('module:usuarios,read');
            Route::post('/', [RoleController::class, 'store'])->middleware('module:usuarios,create');
            Route::put('/{role}', [RoleController::class, 'update'])->middleware('module:usuarios,update');
            Route::patch('/{role}', [RoleController::class, 'update'])->middleware('module:usuarios,update');
            Route::delete('/{role}', [RoleController::class, 'destroy'])->middleware('module:usuarios,delete');
        });

        Route::prefix('devoluciones')->group(function () {
            Route::get('/', [DevolucionController::class, 'index'])->middleware('module:devoluciones,read');
            Route::post('/', [DevolucionController::class, 'store'])->middleware('module:devoluciones,create');
            Route::get('/{devolucion}', [DevolucionController::class, 'show'])->middleware('module:devoluciones,read');
            Route::post('/{devolucion}/aprobar', [DevolucionController::class, 'aprobar'])
                ->middleware('module:devoluciones,update');
            Route::post('/{devolucion}/rechazar', [DevolucionController::class, 'rechazar'])
                ->middleware('module:devoluciones,update');
            Route::post('/{devolucion}/nota-credito', [DevolucionController::class, 'notaCredito'])
                ->middleware('module:devoluciones,update');
        });

        Route::prefix('compras')->group(function () {
            Route::get('/', [CompraController::class, 'index'])->middleware('module:compras,read');
            Route::post('/', [CompraController::class, 'store'])->middleware('module:compras,create');
            Route::get('/{compra}', [CompraController::class, 'show'])->middleware('module:compras,read');
            Route::post('/{compra}/aprobar', [CompraController::class, 'aprobar'])
                ->middleware('module:compras,update');
            Route::post('/{compra}/rechazar', [CompraController::class, 'rechazar'])
                ->middleware('module:compras,update');
        });

        Route::prefix('gastos')->group(function () {
            Route::get('/', [GastoController::class, 'index'])->middleware('module:gastos,read');
            Route::post('/', [GastoController::class, 'store'])->middleware('module:gastos,create');
            Route::get('/{gasto}', [GastoController::class, 'show'])->middleware('module:gastos,read');
            Route::put('/{gasto}', [GastoController::class, 'update'])->middleware('module:gastos,update');
            Route::delete('/{gasto}', [GastoController::class, 'destroy'])->middleware('module:gastos,delete');
            Route::post('/{gasto}/pagos', [GastoController::class, 'storePago'])
                ->middleware('module:gastos,update');
            Route::post('/{gasto}/comprobantes', [GastoController::class, 'storeComprobante'])
                ->middleware('module:gastos,update');
        });

        Route::prefix('notificaciones')->group(function () {
            Route::get('/', [NotificacionController::class, 'index']);
            Route::post('/', [NotificacionController::class, 'store'])
                ->middleware('module:dashboard,create');
            Route::patch('/{notificacion}/leer', [NotificacionController::class, 'markRead']);
            Route::post('/leer-todas', [NotificacionController::class, 'markAllRead']);
        });

        Route::prefix('liquidaciones')->group(function () {
            Route::get('/', [LiquidacionGastoController::class, 'index'])
                ->middleware('module:liquidaciones,read');
            Route::post('/upsert', [LiquidacionGastoController::class, 'upsert'])
                ->middleware('module:liquidaciones,update');
        });

        Route::prefix('reportes')->group(function () {
            Route::get('/ventas', [ReporteController::class, 'ventas'])
                ->middleware('module:reportes,read');
            Route::get('/inventario', [ReporteController::class, 'inventario'])
                ->middleware('module:reportes,read');
            Route::get('/gastos', [ReporteController::class, 'gastos'])
                ->middleware('module:reportes,read');
            Route::get('/export', [ReporteController::class, 'export'])
                ->middleware('module:reportes,read');
        });

        Route::post('/rpc/{fn}', [RpcController::class, 'invoke']);

        Route::prefix('licencia')->group(function () {
            Route::get('/', [LicenciaController::class, 'show'])->withoutMiddleware('auth:sanctum');
            Route::patch('/', [LicenciaController::class, 'update']);
        });

        Route::prefix('ventas')->group(function () {
            Route::get('/', [VentaController::class, 'index'])->middleware('module:ventas,read');
            Route::post('/', [VentaController::class, 'store'])->middleware('module:ventas,create');
            Route::get('/{venta}', [VentaController::class, 'show'])->middleware('module:ventas,read');
            Route::delete('/{venta}', [VentaController::class, 'destroy'])->middleware('module:ventas,delete');
        });

        Route::prefix('facturas')->group(function () {
            Route::get('/', [FacturaController::class, 'index'])->middleware('module:facturacion,read');
            Route::get('/{factura}', [FacturaController::class, 'show'])->middleware('module:facturacion,read');
            Route::get('/{factura}/pdf', [FacturaController::class, 'pdf'])->middleware('module:facturacion,read');
            Route::post('/{factura}/abonos', [FacturaController::class, 'storeAbono'])
                ->middleware('module:facturacion,update');
        });

        Route::prefix('db')->group(function () {
            Route::get('/{table}', [DbController::class, 'index'])->middleware('dbmodule:read');
            Route::post('/{table}', [DbController::class, 'store'])->middleware('dbmodule:create');
            Route::patch('/{table}', [DbController::class, 'update'])->middleware('dbmodule:update');
            Route::put('/{table}', [DbController::class, 'update'])->middleware('dbmodule:update');
            Route::delete('/{table}', [DbController::class, 'destroy'])->middleware('dbmodule:delete');
        });

        Route::prefix('storage')->group(function () {
            Route::post('/{bucket}', [StorageController::class, 'upload']);
            Route::get('/{bucket}/{path}', [StorageController::class, 'show'])
                ->where('path', '.*');
            Route::delete('/{bucket}/{path}', [StorageController::class, 'destroy'])
                ->where('path', '.*');
        });
    });
});
