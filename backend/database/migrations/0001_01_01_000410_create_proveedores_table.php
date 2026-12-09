<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('proveedores', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('nombre');
            $table->string('empresa')->nullable();
            $table->string('nit', 50)->nullable();
            $table->string('telefono', 50)->nullable();
            $table->string('email')->nullable();
            $table->string('direccion', 500)->nullable();
            $table->string('contacto')->nullable();
            $table->string('codigo', 100)->nullable();
            $table->char('categoria_id', 36)->nullable();
            $table->string('categoria')->nullable();
            $table->string('estado', 30)->nullable()->default('activo');
            $table->decimal('deuda', 14, 2)->nullable()->default(0);
            $table->integer('pedidos')->nullable()->default(0);
            $table->string('updated_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('categoria_id');
            $table->index('estado');
            $table->foreign('categoria_id')->references('id')->on('categorias')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('proveedores');
    }
};
