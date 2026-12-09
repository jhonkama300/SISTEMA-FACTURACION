<?php

use App\Models\Compra;
use App\Models\Gasto;
use App\Models\GastoComprobante;
use App\Models\Producto;
use App\Models\Proveedor;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);

    Sanctum::actingAs(authUsuario('Administrador', [
        'rol' => 'Administrador',
        'identificacion' => '800000001',
        'email' => 'admin@example.com',
    ]));

    $this->proveedor = Proveedor::query()->create(['nombre' => 'Distribuidora XYZ', 'estado' => 'activo']);

    $this->producto = Producto::query()->create([
        'codigo' => 'PRD-001',
        'nombre' => 'Jabón Rey',
        'stock' => 0,
        'precio_compra' => 1000,
        'precio_venta' => 2000,
    ]);
});

function compraPayload(array $overrides = []): array
{
    return array_merge([
        'proveedor_id' => null,
        'items' => [],
        'incluir_iva' => false,
    ], $overrides);
}

it('creates a compra with items, linked gasto and proveedor deuda', function () {
    $response = $this->postJson('/api/v1/compras', compraPayload([
        'proveedor_id' => $this->proveedor->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad' => 10, 'precio_unitario' => 1000]],
    ]));

    $response->assertCreated()
        ->assertJsonPath('data.estado', 'Pendiente')
        ->assertJsonStructure(['data' => ['id', 'numero_compra', 'items', 'gastos']]);

    $compra = Compra::query()->firstOrFail();

    expect((float) $compra->subtotal)->toBe(10000.0);
    expect((float) $compra->total)->toBe(10000.0);
    expect($compra->created_by)->not->toBeNull();
    expect($compra->items()->count())->toBe(1);
    expect($compra->numero_compra)->toStartWith('CMP-');

    $gasto = Gasto::query()->firstOrFail();

    expect($gasto->es_compra)->toBeTrue();
    expect((float) $gasto->saldo_pendiente)->toBe(10000.0);
    expect($gasto->compra_id)->toBe($compra->id);
    expect($gasto->numero_compra)->toBe($compra->numero_compra);

    $proveedor = $this->proveedor->fresh();

    expect((float) $proveedor->deuda)->toBe(10000.0);
    expect($proveedor->pedidos)->toBe(1);
});

it('adds iva when requested', function () {
    $compra = $this->postJson('/api/v1/compras', compraPayload([
        'proveedor_id' => $this->proveedor->id,
        'incluir_iva' => true,
        'items' => [['producto_id' => $this->producto->id, 'cantidad' => 10, 'precio_unitario' => 1000]],
    ]))->json('data');

    $model = Compra::query()->find($compra['id']);

    expect((float) $model->iva)->toBe(1900.0);
    expect((float) $model->total)->toBe(11900.0);
});

it('approves a compra, increases stock and keeps the gasto', function () {
    $id = $this->postJson('/api/v1/compras', compraPayload([
        'proveedor_id' => $this->proveedor->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad' => 10, 'precio_unitario' => 1000]],
    ]))->json('data.id');

    $this->postJson("/api/v1/compras/{$id}/aprobar")
        ->assertOk()
        ->assertJsonPath('message', 'Compra aprobada e inventario actualizado.');

    $compra = Compra::query()->firstOrFail();

    expect($compra->estado)->toBe('Aprobada');
    expect($compra->aprobada_por)->not->toBeNull();
    expect($this->producto->fresh()->stock)->toBe(10);
    $this->assertDatabaseHas('gastos', ['compra_id' => $compra->id]);
});

it('rejects a compra, removes the gasto and reverts the proveedor deuda', function () {
    $id = $this->postJson('/api/v1/compras', compraPayload([
        'proveedor_id' => $this->proveedor->id,
        'items' => [['producto_id' => $this->producto->id, 'cantidad' => 10, 'precio_unitario' => 1000]],
    ]))->json('data.id');

    $this->postJson("/api/v1/compras/{$id}/rechazar", [])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'El motivo del rechazo es obligatorio.');

    $this->postJson("/api/v1/compras/{$id}/rechazar", ['motivo_rechazo' => 'Precio alto'])
        ->assertOk()
        ->assertJsonPath('message', 'Compra rechazada.');

    $compra = Compra::query()->firstOrFail();

    expect($compra->estado)->toBe('Rechazada');
    expect($compra->motivo_rechazo)->toBe('Precio alto');
    expect($this->producto->fresh()->stock)->toBe(0);
    $this->assertDatabaseCount('gastos', 0);

    $proveedor = $this->proveedor->fresh();

    expect((float) $proveedor->deuda)->toBe(0.0);
    expect($proveedor->pedidos)->toBe(0);
});

it('creates gastos with proveedor deuda and registers pagos', function () {
    $gastoId = $this->postJson('/api/v1/gastos', [
        'nombre' => 'Arriendo bodega',
        'categoria' => 'Operación',
        'valor' => 2000,
        'proveedor_id' => $this->proveedor->id,
    ])->json('data.id');

    $this->assertDatabaseHas('proveedores', ['id' => $this->proveedor->id, 'deuda' => 2000]);

    $this->postJson("/api/v1/gastos/{$gastoId}/pagos", ['monto' => 2500])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'El pago excede el saldo pendiente: 2000.');

    $this->postJson("/api/v1/gastos/{$gastoId}/pagos", ['monto' => 500])
        ->assertCreated()
        ->assertJsonPath('message', 'Pago registrado.');

    $gasto = Gasto::query()->findOrFail($gastoId);

    expect((float) $gasto->monto_pagado)->toBe(500.0);
    expect((float) $gasto->saldo_pendiente)->toBe(1500.0);
    expect($gasto->estado_pago)->toBe('Parcial');
    expect($gasto->historial_pagos_snapshot)->toBeArray();

    $this->postJson("/api/v1/gastos/{$gastoId}/pagos", ['monto' => 1500])->assertCreated();

    $gasto->refresh();

    expect((float) $gasto->monto_pagado)->toBe(2000.0);
    expect($gasto->estado_pago)->toBe('Pagado');
    expect((float) $this->proveedor->fresh()->deuda)->toBe(0.0);

    $this->deleteJson("/api/v1/gastos/{$gastoId}")
        ->assertOk()
        ->assertJsonPath('message', 'Gasto eliminado.');
});

it('attaches a comprobante file and lists gastos', function () {
    Storage::fake('public');

    $gastoId = $this->postJson('/api/v1/gastos', [
        'nombre' => 'Papelería',
        'valor' => 300,
    ])->json('data.id');

    $response = $this->post("/api/v1/gastos/{$gastoId}/comprobantes", [
        'file' => UploadedFile::fake()->create('recibo.pdf', 10),
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.url', fn ($url) => str_contains($url, 'comprobantes-pago'));

    $comprobante = GastoComprobante::query()->firstOrFail();

    expect($comprobante->storage_key)->toStartWith('comprobantes-pago/');
    Storage::disk('public')->assertExists($comprobante->storage_key);

    $this->postJson("/api/v1/gastos/{$gastoId}/comprobantes", [
        'url' => 'https://cdn.example.com/recibo2.pdf',
        'storage_key' => 'comprobantes-pago/ext.pdf',
        'tipo' => 'application/pdf',
    ])->assertCreated();

    $this->getJson('/api/v1/gastos')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/gastos?estado_pago=Pendiente')->assertOk()->assertJsonCount(1, 'data');
    $this->getJson('/api/v1/gastos?es_compra=1')->assertOk()->assertJsonCount(0, 'data');
});
