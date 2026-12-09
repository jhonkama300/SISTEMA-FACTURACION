<?php

use App\Models\Cliente;
use App\Models\Entrega;
use App\Models\Producto;
use App\Models\Venta;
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

    $this->producto1 = Producto::query()->create([
        'codigo' => 'PRD-001',
        'nombre' => 'Jabón Rey',
        'stock' => 50,
        'precio_compra' => 1000,
        'precio_venta' => 2000,
    ]);

    $this->producto2 = Producto::query()->create([
        'codigo' => 'PRD-002',
        'nombre' => 'Detergente',
        'stock' => 20,
        'precio_compra' => 3000,
        'precio_venta' => 5000,
    ]);

    $this->cliente = Cliente::query()->create([
        'codigo' => 'CL-001',
        'nombre' => 'Tienda La Esquina',
        'poblacion' => 'Bogotá',
        'nit' => '900123456',
        'estado' => 'activo',
    ]);
});

function ventaPayload(array $overrides = []): array
{
    return array_merge([
        'cliente_id' => null,
        'items' => [],
        'condicion_pago' => 'Contado',
        'metodo_pago' => 'Efectivo',
    ], $overrides);
}

it('creates a venta with factura, items and stock decrement', function () {
    $response = $this->postJson('/api/v1/ventas', ventaPayload([
        'cliente_id' => $this->cliente->id,
        'items' => [
            [
                'producto_id' => $this->producto1->id,
                'cantidad' => 2,
                'precio_unitario' => 1000,
                'descuento_porcentaje' => 10,
            ],
            [
                'producto_id' => $this->producto2->id,
                'cantidad' => 1,
                'precio_unitario' => 5000,
            ],
        ],
        'descuento_global' => 100,
    ]));

    $response->assertCreated()
        ->assertJsonPath('data.no_factura', 'FAC-989086')
        ->assertJsonPath('data.estado', 'completada');

    $venta = Venta::query()->firstOrFail();

    expect((float) $venta->subtotal)->toBe(1800.0 + 5000.0);
    expect((float) $venta->descuento_total)->toBe(300.0);
    expect((float) $venta->total)->toBe(6700.0);
    expect($venta->cliente_nombre)->toBe('Tienda La Esquina');
    expect($venta->items()->count())->toBe(2);
    expect($venta->items_snapshot)->toBeArray();

    expect($this->producto1->fresh()->stock)->toBe(48);
    expect($this->producto2->fresh()->stock)->toBe(19);

    $factura = $venta->factura()->first();

    expect($factura)->not->toBeNull();
    expect($factura->no_factura)->toBe('FAC-989086');
    expect($factura->estado)->toBe('Pendiente');
    expect($factura->tipo)->toBe('venta');
    expect((float) $factura->total)->toBe(6700.0);
    expect($factura->items()->count())->toBe(2);
    expect($factura->productos_snapshot)->toBeArray();
});

it('rejects ventas with insufficient stock and leaves no side effects', function () {
    $this->postJson('/api/v1/ventas', ventaPayload([
        'items' => [
            ['producto_id' => $this->producto2->id, 'cantidad' => 25, 'precio_unitario' => 5000],
        ],
    ]))->assertUnprocessable()
        ->assertJsonPath('message', 'Stock insuficiente para Detergente: disponible 20, requerido 25.');

    $this->assertDatabaseCount('ventas', 0);
    $this->assertDatabaseCount('facturas', 0);
    $this->assertDatabaseCount('venta_items', 0);
    $this->assertDatabaseHas('consecutivos', ['nombre' => 'facturas', 'ultimo_valor' => 989085]);
    expect($this->producto2->fresh()->stock)->toBe(20);
});

it('does not touch stock when no_afecta_inventario is true', function () {
    $this->postJson('/api/v1/ventas', ventaPayload([
        'items' => [
            ['producto_id' => $this->producto1->id, 'cantidad' => 5, 'precio_unitario' => 1000],
        ],
        'no_afecta_inventario' => true,
    ]))->assertCreated();

    expect($this->producto1->fresh()->stock)->toBe(50);
    expect($this->producto1->fresh()->stock)->toBe(50);

    $venta = Venta::query()->firstOrFail();

    expect($venta->no_afecta_inventario)->toBeTrue();
});

it('cancels a venta, restores stock and voids the factura', function () {
    $ventaId = $this->postJson('/api/v1/ventas', ventaPayload([
        'items' => [
            ['producto_id' => $this->producto1->id, 'cantidad' => 3, 'precio_unitario' => 1000],
        ],
    ]))->json('data.id');

    $this->deleteJson("/api/v1/ventas/{$ventaId}", ['motivo' => 'Error de registro'])
        ->assertOk()
        ->assertJsonPath('message', 'Venta anulada.');

    $venta = Venta::query()->firstOrFail();

    expect($venta->estado)->toBe('anulada');
    expect($this->producto1->fresh()->stock)->toBe(50);

    $factura = $venta->factura()->first();

    expect($factura->anulada)->toBeTrue();
    expect($factura->estado)->toBe('Anulada');
    expect($factura->motivo_anulacion)->toBe('Error de registro');
    expect($factura->anulada_por)->not->toBeNull();

    $this->deleteJson("/api/v1/ventas/{$ventaId}")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'La venta ya está anulada.');
});

it('lists ventas with filters', function () {
    $this->postJson('/api/v1/ventas', ventaPayload([
        'cliente_id' => $this->cliente->id,
        'items' => [['producto_id' => $this->producto1->id, 'cantidad' => 1, 'precio_unitario' => 1000]],
    ]))->assertCreated();

    $this->postJson('/api/v1/ventas', ventaPayload([
        'items' => [['producto_id' => $this->producto1->id, 'cantidad' => 1, 'precio_unitario' => 1000]],
        'condicion_pago' => 'Crédito',
    ]))->assertCreated();

    $this->getJson('/api/v1/ventas')->assertOk()->assertJsonCount(2, 'data');
    $this->getJson('/api/v1/ventas?cliente_id='.$this->cliente->id)->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/ventas?q=FAC-989086')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/ventas?condicion_pago=Contado')->assertOk()->assertJsonCount(2, 'data');
});

it('creates an optional entrega when a distribuidor is provided', function () {
    $distribuidor = authUsuario('Distribuidor', [
        'identificacion' => '600000001',
        'nombre' => 'Distribuidor Uno',
        'email' => 'distribuidor@example.com',
        'rol' => 'Distribuidor',
    ]);

    $this->postJson('/api/v1/ventas', ventaPayload([
        'cliente_id' => $this->cliente->id,
        'items' => [['producto_id' => $this->producto1->id, 'cantidad' => 1, 'precio_unitario' => 1000]],
        'distribuidor_id' => $distribuidor->id,
    ]))->assertCreated();

    $venta = Venta::query()->firstOrFail();
    $entrega = Entrega::query()->firstOrFail();

    expect($entrega->consecutivo)->toBe('ENT-5153');
    expect($entrega->venta_id)->toBe($venta->id);
    expect($entrega->no_factura)->toBe($venta->no_factura);
    expect($entrega->cliente_nombre)->toBe('Tienda La Esquina');
    expect($entrega->distribuidor_id)->toBe($distribuidor->id);
    expect($entrega->distribuidor_nombre)->toBe('Distribuidor Uno');
    expect($entrega->estado)->toBe('Pendiente');
    expect((float) $entrega->total)->toBe(1000.0);
    expect($entrega->productos_snapshot)->toBeArray();

    $this->assertDatabaseCount('entregas', 1);
});

it('does not create an entrega without distribuidor', function () {
    $this->postJson('/api/v1/ventas', ventaPayload([
        'cliente_id' => $this->cliente->id,
        'items' => [['producto_id' => $this->producto1->id, 'cantidad' => 1, 'precio_unitario' => 1000]],
    ]))->assertCreated();

    $this->assertDatabaseCount('entregas', 0);
});

it('forbids vendors without permissions and forces their own vendedor_id', function () {
    Sanctum::actingAs(authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'nombre' => 'Vendedor Uno',
        'email' => 'vendedor@example.com',
    ]));

    $otro = authUsuario('Distribuidor', [
        'identificacion' => '600000001',
        'nombre' => 'Distribuidor Uno',
        'email' => 'distribuidor@example.com',
    ]);

    $this->postJson('/api/v1/ventas', ventaPayload([
        'items' => [['producto_id' => $this->producto1->id, 'cantidad' => 1, 'precio_unitario' => 1000]],
        'vendedor_id' => $otro->id,
    ]))->assertForbidden();

    $this->postJson('/api/v1/ventas', ventaPayload([
        'items' => [['producto_id' => $this->producto1->id, 'cantidad' => 1, 'precio_unitario' => 1000]],
    ]))->assertCreated();

    $venta = Venta::query()->firstOrFail();

    expect($venta->vendedor)->toBe('Vendedor Uno');
});
