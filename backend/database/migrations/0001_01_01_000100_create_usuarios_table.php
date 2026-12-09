<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('usuarios', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('identificacion', 64)->unique();
            $table->string('nombre');
            $table->string('email')->nullable()->unique();
            $table->string('telefono', 50)->nullable();
            $table->string('password')->nullable();
            $table->string('rol', 100)->default('Vendedor');
            $table->string('estado', 30)->default('Activo');
            $table->string('ultimo_acceso', 64)->nullable();
            $table->longText('foto')->nullable();
            $table->char('legacy_auth_user_id', 36)->nullable()->unique();
            $table->timestamp('email_verified_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
            $table->softDeletes();

            $table->index('estado');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('usuarios');
    }
};
