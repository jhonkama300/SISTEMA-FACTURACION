<?php

use App\Models\Role;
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

it('lists roles with users count and system flag', function () {
    $response = $this->getJson('/api/v1/roles')->assertOk();

    $names = collect($response->json('data'))->pluck('name')->all();

    expect($names)->toContain('Administrador', 'Vendedor', 'Distribuidor', 'ZZROLE');

    $admin = collect($response->json('data'))->firstWhere('name', 'Administrador');

    expect($admin['system'])->toBeTrue();
    expect($admin['allowed_views'])->toContain('/dashboard/configuracion');
});

it('creates a custom role with permissions derived from views', function () {
    $response = $this->postJson('/api/v1/roles', [
        'name' => 'Supervisor',
        'description' => 'Supervisa ventas',
        'allowed_views' => ['/dashboard', '/dashboard/ventas', '/dashboard/ventas:update'],
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.name', 'Supervisor')
        ->assertJsonPath('data.system', false);

    $role = Role::query()->where('name', 'Supervisor')->firstOrFail();

    expect($role->hasPermissionTo('ventas'))->toBeTrue();
    expect($role->hasPermissionTo('ventas.read'))->toBeTrue();
    expect($role->hasPermissionTo('ventas.update'))->toBeTrue();
    expect($role->hasPermissionTo('ventas.create'))->toBeFalse();

    $this->postJson('/api/v1/roles', ['name' => 'Supervisor'])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['name']);
});

it('updates allowed_views of a system role without renaming it', function () {
    $role = Role::query()->where('name', 'Distribuidor')->firstOrFail();

    $this->putJson("/api/v1/roles/{$role->id}", [
        'name' => 'Nuevo Nombre',
        'allowed_views' => ['/dashboard', '/dashboard/entregas'],
    ])->assertUnprocessable()
        ->assertJsonPath('message', 'Los roles del sistema no pueden renombrarse.');

    $this->putJson("/api/v1/roles/{$role->id}", [
        'allowed_views' => ['/dashboard', '/dashboard/entregas'],
    ])->assertOk()
        ->assertJsonPath('data.name', 'Distribuidor')
        ->assertJsonPath('data.allowed_views', ['/dashboard', '/dashboard/entregas']);

    $role->refresh();

    expect($role->hasPermissionTo('entregas'))->toBeTrue();
    expect($role->hasPermissionTo('entregas.read'))->toBeTrue();
    expect($role->hasPermissionTo('entregas.create'))->toBeFalse();
});

it('renames a custom role and keeps usuarios.rol in sync', function () {
    $role = Role::query()->create([
        'name' => 'Supervisor',
        'guard_name' => 'web',
        'description' => '',
        'allowed_views' => ['/dashboard'],
    ]);

    $usuario = authUsuario('Supervisor', [
        'rol' => 'Supervisor',
        'email' => 'supervisor@example.com',
    ]);
    $usuario->assignRole('Supervisor');

    $this->putJson("/api/v1/roles/{$role->id}", ['name' => 'Coordinador'])
        ->assertOk()
        ->assertJsonPath('data.name', 'Coordinador');

    expect($usuario->fresh()->rol)->toBe('Coordinador');
    expect($usuario->fresh()->hasRole('Coordinador'))->toBeTrue();
});

it('protects the Administrador role', function () {
    $role = Role::query()->where('name', 'Administrador')->firstOrFail();

    $this->putJson("/api/v1/roles/{$role->id}", ['name' => 'Root'])
        ->assertForbidden();

    $this->deleteJson("/api/v1/roles/{$role->id}")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Los roles del sistema no pueden eliminarse.');
});

it('deletes empty custom roles but not roles with users', function () {
    $role = Role::query()->create([
        'name' => 'Temporal',
        'guard_name' => 'web',
        'description' => '',
        'allowed_views' => ['/dashboard'],
    ]);

    $this->deleteJson("/api/v1/roles/{$role->id}")->assertOk();
    $this->assertDatabaseMissing('roles', ['id' => $role->id]);

    $asignado = Role::query()->create([
        'name' => 'Ocupado',
        'guard_name' => 'web',
        'description' => '',
        'allowed_views' => ['/dashboard'],
    ]);

    authUsuario('Ocupado', ['rol' => 'Ocupado', 'email' => 'ocupado@example.com'])
        ->assignRole('Ocupado');

    $this->deleteJson("/api/v1/roles/{$asignado->id}")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'El rol tiene usuarios asignados.');
});
