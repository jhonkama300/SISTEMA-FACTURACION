<?php

use App\Models\Notificacion;
use Database\Seeders\ConsecutivoSeeder;
use Database\Seeders\RolePermissionSeeder;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    $this->seed(ConsecutivoSeeder::class);

    Sanctum::actingAs(authUsuario('Administrador', [
        'rol' => 'Administrador',
        'identificacion' => '800000001',
        'email' => 'admin@example.com',
    ]));
});

it('lists and creates notifications, marks one and all as read', function () {
    $admin = auth()->user();

    $notificaciones = Notificacion::query()->create([
        'titulo' => 'Stock bajo',
        'mensaje' => 'Jabón Rey bajo stock',
        'tipo' => 'stock',
        'leida' => false,
    ]);

    Notificacion::query()->create([
        'titulo' => 'Para ti',
        'mensaje' => 'Mensaje directo',
        'tipo' => 'mensaje',
        'usuario_id' => $admin->id,
        'leida' => false,
    ]);

    Notificacion::query()->create([
        'titulo' => 'De otro',
        'mensaje' => 'No es tuya',
        'tipo' => 'mensaje',
        'usuario_id' => authUsuario('Vendedor', ['email' => 'v@example.com'])->id,
    ]);

    $this->getJson('/api/v1/notificaciones')
        ->assertOk()
        ->assertJsonCount(2, 'data');

    $this->getJson('/api/v1/notificaciones?no_leidas=1')
        ->assertOk()
        ->assertJsonCount(2, 'data');

    $creada = $this->postJson('/api/v1/notificaciones', [
        'titulo' => 'Nueva',
        'mensaje' => 'Creada por API',
        'tipo' => 'info',
    ]);

    $creada->assertCreated()->assertJsonPath('data.titulo', 'Nueva');

    $id = $creada->json('data.id');

    $this->patchJson("/api/v1/notificaciones/{$id}/leer")
        ->assertOk()
        ->assertJsonPath('message', 'Notificación marcada como leída.');

    expect(Notificacion::query()->findOrFail($id)->leida)->toBeTrue();

    $this->postJson('/api/v1/notificaciones/leer-todas')
        ->assertOk();

    // Quedan: la global (broadcast) y la del otro usuario.
    expect(Notificacion::query()->where('leida', false)->count())->toBe(2);
});

it('upserts liquidaciones by vendedor and fecha', function () {
    $creada = $this->postJson('/api/v1/liquidaciones/upsert', [
        'vendedor' => 'Carlos Pérez',
        'fecha' => '2026-12-01',
        'gastos_viaje' => 50000,
        'descuento_salud' => 10000,
        'efectivo_recibido' => 300000,
    ]);

    $creada->assertOk()
        ->assertJsonPath('data.vendedor', 'Carlos Pérez')
        ->assertJsonPath('data.gastos_viaje', '50000.00');

    $this->postJson('/api/v1/liquidaciones/upsert', [
        'vendedor' => 'Carlos Pérez',
        'fecha' => '2026-12-01',
        'gastos_viaje' => 60000,
        'descuento_vendedor' => 5000,
    ])->assertOk()
        ->assertJsonPath('data.gastos_viaje', '60000.00');

    $this->assertDatabaseCount('liquidaciones_gastos', 1);

    $this->postJson('/api/v1/liquidaciones/upsert', [
        'vendedor' => 'Marta Ruiz',
        'fecha' => '2026-12-01',
        'gastos_viaje' => 10000,
    ])->assertOk();

    $this->assertDatabaseCount('liquidaciones_gastos', 2);

    $this->getJson('/api/v1/liquidaciones?vendedor=Carlos Pérez')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->assertDatabaseHas('liquidaciones_gastos', [
        'vendedor' => 'Carlos Pérez',
        'descuento_vendedor' => '5000.00',
    ]);
});

it('exposes sales and inventory reports', function () {
    $this->getJson('/api/v1/reportes/ventas')
        ->assertOk()
        ->assertJsonPath('data.resumen.total_ventas', 0);

    $this->getJson('/api/v1/reportes/inventario')
        ->assertOk()
        ->assertJsonStructure(['data' => ['resumen' => ['total_productos', 'productos_bajo_stock', 'valor_inventario'], 'bajo_stock']]);

    $this->getJson('/api/v1/reportes/gastos')
        ->assertOk()
        ->assertJsonStructure(['data' => ['resumen', 'por_categoria']]);
});

it('forbids users without reportes permission', function () {
    Sanctum::actingAs(authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'nombre' => 'Vendedor Uno',
        'email' => 'vendedor@example.com',
    ]));

    $this->getJson('/api/v1/reportes/ventas')->assertForbidden();
    $this->getJson('/api/v1/reportes/inventario')->assertForbidden();
    $this->getJson('/api/v1/reportes/gastos')->assertForbidden();
});
