<?php

use Database\Seeders\RolePermissionSeeder;

beforeEach(function () {
    $this->seed(RolePermissionSeeder::class);
});

it('logs in with valid credentials and returns a token', function () {
    $usuario = authUsuario('Vendedor', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
    ]);

    $response = $this->postJson('/api/v1/auth/login', [
        'identificacion' => ' 1234567890 ',
        'password' => 'secret123',
        'device_name' => 'pest',
    ]);

    $response->assertOk()
        ->assertJsonPath('token_type', 'Bearer')
        ->assertJsonPath('user.id', $usuario->id)
        ->assertJsonPath('user.identificacion', '1234567890')
        ->assertJsonPath('user.rol', 'Vendedor')
        ->assertJsonPath('roles.0', 'Vendedor')
        ->assertJsonPath('is_super_user', false)
        ->assertJsonStructure([
            'token',
            'user' => ['id', 'identificacion', 'nombre', 'email', 'rol', 'estado', 'ultimo_acceso'],
            'permissions',
            'allowed_views',
        ]);

    expect($response->json('token'))->toBeString()->not->toBeEmpty();
    expect($response->json('user'))->not->toHaveKey('password');
    expect($response->json('allowed_views'))->toContain('/dashboard', '/dashboard/ventas');

    $this->assertDatabaseHas('personal_access_tokens', ['name' => 'pest']);
    expect($usuario->fresh()->ultimo_acceso)->not->toBeNull();
});

it('rejects invalid credentials', function () {
    authUsuario('Vendedor', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'identificacion' => '1234567890',
        'password' => 'wrong-password',
    ])->assertUnauthorized()
        ->assertJsonPath('message', 'Credenciales inválidas.');

    $this->postJson('/api/v1/auth/login', [
        'identificacion' => 'no-existe',
        'password' => 'secret123',
    ])->assertUnauthorized();

    $this->assertDatabaseCount('personal_access_tokens', 0);
});

it('rejects inactive users', function () {
    authUsuario('Vendedor', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
        'estado' => 'Inactivo',
    ]);

    $this->postJson('/api/v1/auth/login', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
    ])->assertForbidden()
        ->assertJsonPath('message', 'Usuario inactivo. Contacte al administrador.');
});

it('validates required login fields', function () {
    $this->postJson('/api/v1/auth/login', [])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['identificacion', 'password']);
});

it('returns the authenticated profile', function () {
    $usuario = authUsuario('Vendedor', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
    ]);

    $token = $this->postJson('/api/v1/auth/login', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
    ])->json('token');

    $this->withToken($token)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('user.id', $usuario->id)
        ->assertJsonPath('user.identificacion', '1234567890')
        ->assertJsonPath('roles.0', 'Vendedor');
});

it('rejects unauthenticated profile requests', function () {
    $this->getJson('/api/v1/auth/me')->assertUnauthorized();
    $this->get('/api/v1/auth/me')->assertUnauthorized();
});

it('revokes the token on logout', function () {
    authUsuario('Vendedor', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
    ]);

    $token = $this->postJson('/api/v1/auth/login', [
        'identificacion' => '1234567890',
        'password' => 'secret123',
    ])->json('token');

    $this->withToken($token)
        ->postJson('/api/v1/auth/logout')
        ->assertOk()
        ->assertJsonPath('message', 'Sesión cerrada.');

    $this->assertDatabaseCount('personal_access_tokens', 0);

    $this->app['auth']->forgetGuards();

    $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();
});

it('flags the configured super user and grants all permissions', function () {
    $super = authUsuario('Administrador', [
        'identificacion' => config('app.super_user_identificacion'),
        'password' => 'secret123',
        'rol' => 'Administrador',
    ]);

    $response = $this->postJson('/api/v1/auth/login', [
        'identificacion' => $super->identificacion,
        'password' => 'secret123',
    ]);

    $response->assertOk()
        ->assertJsonPath('is_super_user', true)
        ->assertJsonPath('user.rol', 'Administrador');

    expect($response->json('allowed_views'))->toContain('/dashboard', '/dashboard/configuracion');
    expect($response->json('permissions'))->toContain('ventas', 'configuracion', 'usuarios');
});
