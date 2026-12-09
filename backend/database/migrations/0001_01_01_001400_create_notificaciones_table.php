<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('notificaciones', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('titulo');
            $table->text('mensaje')->nullable();
            $table->string('tipo', 30)->default('info');
            $table->boolean('leida')->default(false);
            $table->char('usuario_id', 36)->nullable();
            $table->string('link', 1024)->nullable();
            $table->timestamp('created_at')->nullable();

            $table->index(['usuario_id', 'leida', 'created_at']);
            $table->foreign('usuario_id')->references('id')->on('usuarios')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notificaciones');
    }
};
