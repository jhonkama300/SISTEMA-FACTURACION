<?php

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
    Storage::fake('public');
});

it('uploads a file to a bucket and returns url and key', function () {
    $response = $this->post('/api/v1/storage/usuarios-fotos', [
        'file' => UploadedFile::fake()->image('foto.png', 100, 100),
    ]);

    $response->assertCreated()
        ->assertJsonPath('bucket', 'usuarios-fotos');

    $key = $response->json('key');

    expect($key)->toStartWith('usuarios-fotos/');
    Storage::disk('public')->assertExists($key);
});

it('uploads a pdf receipt to comprobantes-pago', function () {
    $response = $this->post('/api/v1/storage/comprobantes-pago', [
        'file' => UploadedFile::fake()->createWithContent('recibo.pdf', "%PDF-1.4\n%%EOF\n"),
    ]);

    $response->assertCreated();

    Storage::disk('public')->assertExists($response->json('key'));
});

it('rejects invalid file types and unknown buckets', function () {
    $this->post('/api/v1/storage/usuarios-fotos', [
        'file' => UploadedFile::fake()->create('virus.exe'),
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['file']);

    $this->post('/api/v1/storage/bucket-falso', [
        'file' => UploadedFile::fake()->image('foto.png'),
    ])->assertNotFound();
});

it('serves and deletes stored files', function () {
    $upload = $this->post('/api/v1/storage/inventario-fotos', [
        'file' => UploadedFile::fake()->image('producto.jpg'),
    ])->json();

    $this->get("/api/v1/storage/{$upload['bucket']}/".basename($upload['key']))
        ->assertOk();

    $this->delete("/api/v1/storage/{$upload['bucket']}/".basename($upload['key']))
        ->assertOk();

    Storage::disk('public')->assertMissing($upload['key']);

    $this->get("/api/v1/storage/{$upload['bucket']}/".basename($upload['key']))
        ->assertNotFound();
});

it('requires authentication for storage endpoints', function () {
    auth()->guard('sanctum')->forgetUser();
    $this->app['auth']->forgetGuards();
    Storage::fake('public');

    $this->post('/api/v1/storage/usuarios-fotos', [
        'file' => UploadedFile::fake()->image('foto.png'),
    ])->assertUnauthorized();
});
