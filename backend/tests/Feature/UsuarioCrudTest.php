<?php

use App\Models\Cliente;
use App\Models\Role;
use App\Models\Usuario;
use Database\Seeders\RolePermissionSeeder;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);

    $this->payload = fn (array $overrides = []): array => array_merge([
        'identificacion' => '9001234567',
        'nombre' => 'Laura GÃ³mez',
        'email' => 'laura@example.com',
        'telefono' => '3001234567',
        'password' => 'secret123',
        'rol' => 'Vendedor',
        'estado' => 'Activo',
    ], $overrides);

    $this->admin = fn (): Usuario => authUsuario('Administrador', [
        'rol' => 'Administrador',
        'identificacion' => '800000001',
        'email' => 'admin@example.com',
    ]);
});

it('lists users with filters and hides the super user from other admins', function () {
    $admin = ($this->admin)();

    authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'nombre' => 'Carlos PÃ©rez',
        'email' => 'carlos@example.com',
    ]);

    authUsuario('Distribuidor', [
        'identificacion' => '700000002',
        'nombre' => 'Marta Ruiz',
        'email' => 'marta@example.com',
        'rol' => 'Distribuidor',
        'estado' => 'Inactivo',
    ]);

    Usuario::factory()->create([
        'identificacion' => config('app.super_user_identificacion'),
        'nombre' => 'Soporte',
        'email' => 'soporte@example.com',
        'rol' => 'Administrador',
    ])->assignRole('Administrador');

    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/usuarios')
        ->assertOk()
        ->assertJsonCount(3, 'data')
        ->assertJsonFragment(['identificacion' => '700000001']);

    $this->getJson('/api/v1/usuarios?q=carlos')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.nombre', 'Carlos PÃ©rez');

    $this->getJson('/api/v1/usuarios?rol=Distribuidor')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.nombre', 'Marta Ruiz');

    $this->getJson('/api/v1/usuarios?estado=Inactivo')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.estado', 'Inactivo');

    $this->getJson('/api/v1/usuarios?q=Soporte')
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('creates a user with hashed password and assigned role', function () {
    Sanctum::actingAs(($this->admin)());

    $response = $this->postJson('/api/v1/usuarios', ($this->payload)());

    $response->assertCreated()
        ->assertJsonPath('data.identificacion', '9001234567')
        ->assertJsonPath('data.email', 'laura@example.com')
        ->assertJsonPath('data.rol', 'Vendedor')
        ->assertJsonPath('data.roles.0', 'Vendedor');

    $usuario = Usuario::query()->where('identificacion', '9001234567')->firstOrFail();

    expect(Hash::check('secret123', $usuario->password))->toBeTrue();
    expect($usuario->hasRole('Vendedor'))->toBeTrue();
    $this->assertDatabaseMissing('usuarios', ['password' => 'secret123']);
});

it('validates unique fields and reserved identification on create', function () {
    Sanctum::actingAs(($this->admin)());

    authUsuario('Vendedor', [
        'identificacion' => '9001234567',
        'email' => 'laura@example.com',
    ]);

    $this->postJson('/api/v1/usuarios', ($this->payload)())
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['identificacion', 'email']);

    $this->postJson('/api/v1/usuarios', ($this->payload)([
        'identificacion' => config('app.super_user_identificacion'),
        'email' => 'otro@example.com',
    ]))->assertUnprocessable()
        ->assertJsonPath('message', 'La identificación está reservada para el usuario soporte.');
});

it('updates a user, syncs the role, password, and vendor name in clients', function () {
    $admin = ($this->admin)();

    $vendedor = authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'nombre' => 'Carlos PÃ©rez',
        'email' => 'carlos@example.com',
    ]);

    $cliente = Cliente::query()->create([
        'nombre' => 'Tienda Uno',
        'vendedor' => 'Carlos PÃ©rez',
        'vendedor_id' => $vendedor->id,
        'estado' => 'activo',
    ]);

    Sanctum::actingAs($admin);

    $this->putJson("/api/v1/usuarios/{$vendedor->id}", [
        'nombre' => 'Carlos Restrepo',
        'rol' => 'Distribuidor',
        'estado' => 'Inactivo',
        'password' => 'nueva-clave',
    ])->assertOk()
        ->assertJsonPath('data.nombre', 'Carlos Restrepo')
        ->assertJsonPath('data.rol', 'Distribuidor')
        ->assertJsonPath('data.estado', 'Inactivo')
        ->assertJsonPath('data.roles.0', 'Distribuidor');

    $vendedor->refresh();

    expect(Hash::check('nueva-clave', $vendedor->password))->toBeTrue();
    expect($vendedor->hasRole('Distribuidor'))->toBeTrue();
    expect($vendedor->hasRole('Vendedor'))->toBeFalse();
    expect($cliente->fresh()->vendedor)->toBe('Carlos Restrepo');
});

it('soft deletes users and prevents self or super user deletion', function () {
    $admin = ($this->admin)();

    $vendedor = authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'email' => 'carlos@example.com',
    ]);

    Sanctum::actingAs($admin);

    $this->deleteJson("/api/v1/usuarios/{$vendedor->id}")
        ->assertOk()
        ->assertJsonPath('message', 'Usuario eliminado.');

    $this->assertSoftDeleted('usuarios', ['id' => $vendedor->id]);

    $this->getJson('/api/v1/usuarios')
        ->assertOk()
        ->assertJsonMissing(['id' => $vendedor->id]);

    $this->postJson("/api/v1/usuarios/{$vendedor->id}/restore")
        ->assertOk()
        ->assertJsonPath('data.id', $vendedor->id);

    $this->assertDatabaseHas('usuarios', ['id' => $vendedor->id, 'deleted_at' => null]);

    $this->deleteJson("/api/v1/usuarios/{$admin->id}")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'No puedes eliminar tu propio usuario.');

    $super = Usuario::factory()->create([
        'identificacion' => config('app.super_user_identificacion'),
        'email' => 'soporte@example.com',
        'rol' => 'Administrador',
    ]);

    $this->deleteJson("/api/v1/usuarios/{$super->id}")
        ->assertUnprocessable()
        ->assertJsonPath('message', 'El usuario soporte no puede eliminarse.');
});

it('forbids users without module permissions', function () {
    $vendedor = authUsuario('Vendedor', ['email' => 'vendedor@example.com']);

    Sanctum::actingAs($vendedor);

    $this->getJson('/api/v1/usuarios')->assertForbidden();
    $this->postJson('/api/v1/usuarios', ($this->payload)())->assertForbidden();
});

it('allows read-only roles to list but not create users', function () {
    $role = Role::query()->create([
        'name' => 'Auditor',
        'guard_name' => 'web',
        'description' => 'Solo lectura de usuarios',
        'allowed_views' => ['/dashboard', '/dashboard/usuarios'],
    ]);
    $role->syncPermissions(['usuarios']);

    $auditor = authUsuario('Auditor', [
        'rol' => 'Auditor',
        'email' => 'auditor@example.com',
    ]);

    Sanctum::actingAs($auditor);

    $this->getJson('/api/v1/usuarios')->assertOk();
    $this->postJson('/api/v1/usuarios', ($this->payload)())->assertForbidden();
});

it('updates the authenticated user password and revokes other tokens', function () {
    $usuario = authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'email' => 'carlos@example.com',
        'password' => 'clave-actual',
    ]);

    $usuario->createToken('otro-dispositivo');

    $token = $usuario->createToken('actual')->plainTextToken;

    $this->withToken($token)
        ->putJson('/api/v1/auth/password', [
            'current_password' => 'clave-actual',
            'password' => 'clave-nueva',
            'password_confirmation' => 'clave-nueva',
        ])->assertOk()
        ->assertJsonPath('message', 'Contraseña actualizada.');

    expect(Hash::check('clave-nueva', $usuario->fresh()->password))->toBeTrue();
    expect($usuario->tokens()->count())->toBe(1);
});

it('rejects password changes with a wrong current password', function () {
    $usuario = authUsuario('Vendedor', [
        'identificacion' => '700000001',
        'email' => 'carlos@example.com',
        'password' => 'clave-actual',
    ]);

    Sanctum::actingAs($usuario);

    $this->putJson('/api/v1/auth/password', [
        'current_password' => 'incorrecta',
        'password' => 'clave-nueva',
        'password_confirmation' => 'clave-nueva',
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['current_password']);
});
