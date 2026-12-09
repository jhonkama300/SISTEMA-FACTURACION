<?php

use App\Models\Configuracion;
use App\Models\Consecutivo;
use App\Models\LicenciaServidor;
use App\Models\Role;
use App\Models\Usuario;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Permission;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
});

it('seeds the five business roles with allowed views', function () {
    expect(Role::count())->toBe(5)
        ->and(Role::where('name', 'Administrador')->first()->allowed_views)
        ->toContain('/dashboard/ventas');
});

it('seeds permissions from the application views', function () {
    expect(Permission::count())->toBeGreaterThan(0)
        ->and(Permission::where('name', 'ventas.create')->exists())->toBeTrue();
});

it('seeds the configurable super user with the admin role', function () {
    $identificacion = config('app.super_user_identificacion');
    $user = Usuario::where('identificacion', $identificacion)->first();

    expect($user)->not->toBeNull()
        ->and($user->hasRole('Administrador'))->toBeTrue();
});

it('seeds the live consecutive values', function () {
    expect(Consecutivo::where('nombre', 'facturas')->value('ultimo_valor'))->toBe(989085)
        ->and(Consecutivo::where('nombre', 'entregas')->value('ultimo_valor'))->toBe(5152)
        ->and(Consecutivo::where('nombre', 'devoluciones')->value('ultimo_valor'))->toBe(1983);
});

it('seeds the singleton configuration and license', function () {
    expect(Configuracion::count())->toBe(1)
        ->and(LicenciaServidor::count())->toBe(1);
});
