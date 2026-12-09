<?php

use App\Models\Cliente;
use App\Models\Producto;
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

it('exports ventas as an xlsx file', function () {
    $producto = Producto::query()->create([
        'codigo' => 'PRD-001',
        'nombre' => 'Jabón Rey',
        'stock' => 50,
        'precio_venta' => 2000,
    ]);

    $cliente = Cliente::query()->create(['nombre' => 'Tienda La Esquina', 'estado' => 'activo']);

    $this->postJson('/api/v1/ventas', [
        'cliente_id' => $cliente->id,
        'items' => [['producto_id' => $producto->id, 'cantidad' => 2, 'precio_unitario' => 2000]],
    ])->assertCreated();

    $response = $this->get('/api/v1/reportes/export?tipo=ventas');

    $response->assertOk();

    expect($response->headers->get('Content-Disposition'))->toContain('ventas-');

    expect($response->getFile()->getContent())->toStartWith('PK');
});

it('exports inventario with filters', function () {
    Producto::query()->create([
        'codigo' => 'PRD-002',
        'nombre' => 'Detergente',
        'stock' => 2,
        'stock_minimo' => 5,
        'precio_compra' => 1000,
    ]);

    $response = $this->get('/api/v1/reportes/export?tipo=inventario&solo_bajo_stock=1');

    $response->assertOk();

    expect($response->getFile()->getContent())->toStartWith('PK');
});

it('rejects unknown export types and users without reportes permission', function () {
    $this->getJson('/api/v1/reportes/export?tipo=facturas')
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['tipo']);

    Sanctum::actingAs(authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'nombre' => 'Vendedor Uno',
        'email' => 'vendedor@example.com',
    ]));

    $this->get('/api/v1/reportes/export?tipo=ventas')->assertForbidden();
});
