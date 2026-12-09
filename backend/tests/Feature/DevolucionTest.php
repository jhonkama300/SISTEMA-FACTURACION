<?php

use App\Models\Cliente;
use App\Models\Devolucion;
use App\Models\Producto;
use App\Models\Venta;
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

    $producto = Producto::query()->create([
        'codigo' => 'PRD-001',
        'nombre' => 'Jabón Rey',
        'stock' => 50,
        'precio_venta' => 2000,
    ]);

    $cliente = Cliente::query()->create([
        'nombre' => 'Tienda La Esquina',
        'estado' => 'activo',
    ]);

    $this->postJson('/api/v1/ventas', [
        'cliente_id' => $cliente->id,
        'items' => [['producto_id' => $producto->id, 'cantidad' => 5, 'precio_unitario' => 2000]],
    ])->assertCreated();

    $this->venta = Venta::query()->firstOrFail();
    $this->factura = $this->venta->factura()->firstOrFail();
    $this->producto = $producto;
});

it('creates a pending devolucion validated against the factura', function () {
    $response = $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'motivo' => 'Producto dañado',
        'items' => [
            ['producto_id' => $this->producto->id, 'cantidad_devuelta' => 2, 'motivo' => 'Deterioro'],
        ],
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.estado', 'Pendiente')
        ->assertJsonPath('data.consecutivo', 'DEV-1984');

    $devolucion = Devolucion::query()->firstOrFail();

    expect((float) $devolucion->total)->toBe(4000.0);
    expect($devolucion->no_factura)->toBe($this->factura->no_factura);
    expect($devolucion->creada_por)->not->toBeNull();
    expect($devolucion->items()->count())->toBe(1);
    expect($devolucion->stock_restaurado)->toBeFalse();
    expect($this->producto->fresh()->stock)->toBe(45);
});

it('rejects devoluciones exceeding the billed quantity', function () {
    $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'items' => [
            ['producto_id' => $this->producto->id, 'cantidad_devuelta' => 6],
        ],
    ])->assertUnprocessable();

    $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad_devuelta' => 3]],
    ])->assertCreated();

    $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad_devuelta' => 3]],
    ])->assertUnprocessable();

    $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad_devuelta' => 2]],
    ])->assertCreated();
});

it('approves a devolucion, restores stock and updates the factura', function () {
    $id = $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad_devuelta' => 2]],
    ])->json('data.id');

    $this->postJson("/api/v1/devoluciones/{$id}/aprobar")
        ->assertOk()
        ->assertJsonPath('message', 'Devolución aprobada.');

    $devolucion = Devolucion::query()->firstOrFail();

    expect($devolucion->estado)->toBe('Aprobada');
    expect($devolucion->stock_restaurado)->toBeTrue();
    expect($devolucion->aprobada_por)->not->toBeNull();
    expect($this->producto->fresh()->stock)->toBe(47);

    $factura = $devolucion->factura()->first();

    expect((float) $factura->vr_devolucion)->toBe(4000.0);
    expect((float) $factura->total_devuelto)->toBe(4000.0);

    $this->postJson("/api/v1/devoluciones/{$id}/aprobar")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Solo se pueden aprobar devoluciones pendientes.');
});

it('rejects a devolucion with a required reason and skips stock', function () {
    $id = $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad_devuelta' => 1]],
    ])->json('data.id');

    $this->postJson("/api/v1/devoluciones/{$id}/rechazar", [])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'El motivo del rechazo es obligatorio.');

    $this->postJson("/api/v1/devoluciones/{$id}/rechazar", ['motivo_rechazo' => 'No aplica'])
        ->assertOk()
        ->assertJsonPath('message', 'Devolución rechazada.');

    $devolucion = Devolucion::query()->firstOrFail();

    expect($devolucion->estado)->toBe('Rechazada');
    expect($devolucion->motivo_rechazo)->toBe('No aplica');
    expect($this->producto->fresh()->stock)->toBe(45);
    expect($devolucion->stock_restaurado)->toBeFalse();
});

it('issues a nota credito only once for approved devoluciones', function () {
    $id = $this->postJson('/api/v1/devoluciones', [
        'factura_id' => $this->factura->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad_devuelta' => 1]],
    ])->json('data.id');

    $this->postJson("/api/v1/devoluciones/{$id}/nota-credito")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Solo las devoluciones aprobadas pueden emitir nota crédito.');

    $this->postJson("/api/v1/devoluciones/{$id}/aprobar")->assertOk();

    $primera = $this->postJson("/api/v1/devoluciones/{$id}/nota-credito");
    $primera->assertOk()->assertJsonPath('consecutivo', 'FAC-989087');

    $this->postJson("/api/v1/devoluciones/{$id}/nota-credito")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'La devolución ya tiene nota crédito.');
});
