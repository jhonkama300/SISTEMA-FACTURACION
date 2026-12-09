<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clientes', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('codigo', 100)->nullable();
            $table->string('poblacion')->nullable();
            $table->string('nombre');
            $table->string('negocio')->nullable();
            $table->string('direccion', 500)->nullable();
            $table->string('telefono', 50)->nullable();
            $table->string('nit', 50)->nullable();
            $table->string('vendedor')->nullable();
            $table->char('vendedor_id', 36)->nullable();
            $table->string('estado', 30)->default('activo');
            $table->string('created_by')->nullable();
            $table->string('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('estado');
            $table->index('nit');
            $table->index('vendedor_id');
            $table->foreign('vendedor_id')->references('id')->on('usuarios')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('clientes');
    }
};
