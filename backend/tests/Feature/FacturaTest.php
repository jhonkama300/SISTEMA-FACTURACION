<?php

use App\Models\Cliente;
use App\Models\Factura;
use App\Models\FacturaAbono;
use App\Models\Producto;
use Database\Seeders\ConsecutivoSeeder;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Str;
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
        'codigo' => 'CL-001',
        'nombre' => 'Tienda La Esquina',
        'poblacion' => 'Bogotá',
        'nit' => '900123456',
        'estado' => 'activo',
    ]);

    $this->postJson('/api/v1/ventas', [
        'cliente_id' => $cliente->id,
        'items' => [['producto_id' => $producto->id, 'cantidad' => 5, 'precio_unitario' => 2000]],
        'condicion_pago' => 'Crédito',
        'metodo_pago' => 'Efectivo',
    ])->assertCreated();

    $this->factura = Factura::query()->firstOrFail();
});

it('lists and shows facturas with items and abonos', function () {
    $this->getJson('/api/v1/facturas')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->getJson('/api/v1/facturas?q=Tienda')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->getJson("/api/v1/facturas/{$this->factura->id}")
        ->assertOk()
        ->assertJsonPath('data.no_factura', $this->factura->no_factura)
        ->assertJsonCount(1, 'data.items');
});

it('registers abonos and marks the factura as paid', function () {
    $this->postJson("/api/v1/facturas/{$this->factura->id}/abonos", [
        'monto' => 3000,
        'metodo_pago' => 'Transferencia',
        'referencia' => 'TR-001',
    ])->assertCreated()
        ->assertJsonPath('message', 'Abono registrado.');

    $this->factura->refresh();

    expect((float) $this->factura->abono)->toBe(3000.0);
    expect($this->factura->estado)->toBe('Pendiente');
    expect($this->factura->abonos()->count())->toBe(1);

    $abono = FacturaAbono::query()->firstOrFail();

    expect((float) $abono->monto)->toBe(3000.0);
    expect($abono->metodo_pago)->toBe('Transferencia');
    expect($abono->referencia)->toBe('TR-001');
    expect($abono->usuario)->not->toBeNull();

    $this->postJson("/api/v1/facturas/{$this->factura->id}/abonos", [
        'monto' => 7000,
    ])->assertCreated();

    $this->factura->refresh();

    expect((float) $this->factura->abono)->toBe(10000.0);
    expect($this->factura->estado)->toBe('Pagada');
});

it('rejects abonos exceeding the saldo', function () {
    $this->postJson("/api/v1/facturas/{$this->factura->id}/abonos", [
        'monto' => 10001,
    ])->assertUnprocessable()
        ->assertJsonPath('message', 'El abono excede el saldo de la factura. Saldo disponible: 10000.');

    $this->assertDatabaseCount('factura_abonos', 0);
});

it('rejects abonos on voided facturas', function () {
    $this->factura->forceFill(['anulada' => true, 'estado' => 'Anulada'])->save();

    $this->postJson("/api/v1/facturas/{$this->factura->id}/abonos", [
        'monto' => 1000,
    ])->assertUnprocessable()
        ->assertJsonPath('message', 'La factura está anulada.');
});

it('downloads the factura pdf', function () {
    $response = $this->getJson("/api/v1/facturas/{$this->factura->id}/pdf");

    $response->assertOk()
        ->assertHeader('Content-Type', 'application/pdf');

    $content = $response->getContent();

    expect(Str::startsWith($content, '%PDF'))->toBeTrue();
});

it('forbids vendors without facturacion permissions', function () {
    Sanctum::actingAs(authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'nombre' => 'Vendedor Uno',
        'email' => 'vendedor@example.com',
    ]));

    $this->getJson('/api/v1/facturas')->assertForbidden();
    $this->postJson("/api/v1/facturas/{$this->factura->id}/abonos", ['monto' => 1000])
        ->assertForbidden();
});
