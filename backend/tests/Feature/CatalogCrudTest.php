<?php

use App\Models\Categoria;
use App\Models\Proveedor;
use Database\Seeders\RolePermissionSeeder;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
    Sanctum::actingAs(authUsuario('Administrador', [
        'rol' => 'Administrador',
        'identificacion' => '800000001',
        'email' => 'admin@example.com',
    ]));
});

it('performs full crud for clientes with vendedor snapshot', function () {
    $vendedor = authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'nombre' => 'Carlos Pérez',
        'email' => 'carlos@example.com',
    ]);

    $response = $this->postJson('/api/v1/clientes', [
        'codigo' => 'CL-001',
        'nombre' => 'Tienda La Esquina',
        'poblacion' => 'Bogotá',
        'telefono' => '3001112233',
        'nit' => '900123456',
        'vendedor_id' => $vendedor->id,
        'estado' => 'activo',
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.nombre', 'Tienda La Esquina');

    $clienteId = $response->json('data.id');

    $this->assertDatabaseHas('clientes', ['id' => $clienteId, 'vendedor' => 'Carlos Pérez']);

    $this->putJson("/api/v1/clientes/{$clienteId}", [
        'nombre' => 'Tienda La Esquina Norte',
    ])->assertOk()->assertJsonPath('data.nombre', 'Tienda La Esquina Norte');

    $this->deleteJson("/api/v1/clientes/{$clienteId}")
        ->assertOk()
        ->assertJsonPath('message', 'Registro eliminado.');

    $this->assertSoftDeleted('clientes', ['id' => $clienteId]);
});

it('performs full crud for categorias', function () {
    $response = $this->postJson('/api/v1/categorias', [
        'nombre' => 'Aseo Hogar',
        'descripcion' => 'Productos de aseo',
        'color' => 'blue',
    ]);

    $response->assertCreated()->assertJsonPath('data.nombre', 'Aseo Hogar');

    $id = $response->json('data.id');

    $this->getJson('/api/v1/categorias?q=aseo')->assertOk()->assertJsonCount(1, 'data');

    $this->putJson("/api/v1/categorias/{$id}", ['color' => 'green'])
        ->assertOk()
        ->assertJsonPath('data.color', 'green');

    $this->deleteJson("/api/v1/categorias/{$id}")->assertOk();

    $this->assertDatabaseMissing('categorias', ['id' => $id]);
});

it('creates proveedores with categoria snapshot and updates it', function () {
    $categoria = Categoria::query()->create(['nombre' => 'Limpieza']);

    $response = $this->postJson('/api/v1/proveedores', [
        'nombre' => 'Distribuidora XYZ',
        'nit' => '900555111',
        'telefono' => '6011234567',
        'categoria_id' => $categoria->id,
        'estado' => 'activo',
        'deuda' => 150.5,
        'pedidos' => 3,
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.deuda', '150.50');

    $proveedorId = $response->json('data.id');

    $this->assertDatabaseHas('proveedores', ['id' => $proveedorId, 'categoria' => 'Limpieza']);

    $otra = Categoria::query()->create(['nombre' => 'Papelería']);

    $this->putJson("/api/v1/proveedores/{$proveedorId}", ['categoria_id' => $otra->id])
        ->assertOk();

    $this->assertDatabaseHas('proveedores', ['id' => $proveedorId, 'categoria' => 'Papelería']);

    $this->deleteJson("/api/v1/proveedores/{$proveedorId}")->assertOk();
    $this->assertSoftDeleted('proveedores', ['id' => $proveedorId]);
});

it('creates productos with snapshots and enforces unique codes', function () {
    $categoria = Categoria::query()->create(['nombre' => 'Cocina']);
    $proveedor = Proveedor::query()->create(['nombre' => 'Cocinas SAS']);

    $response = $this->postJson('/api/v1/productos', [
        'codigo' => 'PRD-001',
        'nombre' => 'Jabón Rey',
        'categoria_id' => $categoria->id,
        'proveedor_id' => $proveedor->id,
        'stock' => 100,
        'precio_compra' => 2000,
        'precio_venta' => 3500,
        'stock_minimo' => 10,
        'codigo_barras' => '7701234567890',
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.codigo_barras', '7701234567890');

    $productoId = $response->json('data.id');

    $this->assertDatabaseHas('productos', ['id' => $productoId, 'categoria' => 'Cocina', 'proveedor' => 'Cocinas SAS']);

    $this->postJson('/api/v1/productos', [
        'codigo' => 'PRD-001',
        'nombre' => 'Otro',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['codigo']);

    $this->postJson('/api/v1/productos', [
        'nombre' => 'Duplicado Barras',
        'codigo_barras' => '7701234567890',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['codigo_barras']);

    $this->putJson("/api/v1/productos/{$productoId}", ['stock' => 80])
        ->assertOk()
        ->assertJsonPath('data.stock', 80);

    $this->deleteJson("/api/v1/productos/{$productoId}")->assertOk();
    $this->assertSoftDeleted('productos', ['id' => $productoId]);
});

it('allows empty codigo_barras duplicates but not repeated values', function () {
    $this->postJson('/api/v1/productos', ['nombre' => 'Sin barras 1'])
        ->assertCreated();

    $this->postJson('/api/v1/productos', ['nombre' => 'Sin barras 2'])
        ->assertCreated();
});

it('forbids users without module permissions for catalog actions', function () {
    Sanctum::actingAs(authUsuario('Vendedor', ['email' => 'vendedor@example.com']));

    $this->getJson('/api/v1/proveedores')->assertForbidden();
    $this->postJson('/api/v1/proveedores', ['nombre' => 'X'])->assertForbidden();
    $this->getJson('/api/v1/productos')->assertForbidden();

    $this->getJson('/api/v1/clientes')->assertOk();
    $this->postJson('/api/v1/clientes', ['nombre' => 'Cliente Vendedor'])->assertCreated();
});
