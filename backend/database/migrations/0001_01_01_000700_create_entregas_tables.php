<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('entregas', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('consecutivo', 64)->unique();
            $table->char('venta_id', 36)->nullable();
            $table->char('cliente_id', 36)->nullable();
            $table->string('cliente_nombre')->nullable();
            $table->string('cliente_poblacion')->nullable();
            $table->string('cliente_direccion', 500)->nullable();
            $table->string('cliente_telefono', 50)->nullable();
            $table->string('cliente_negocio')->nullable();
            $table->decimal('total', 14, 2)->default(0);
            $table->decimal('total_devuelto', 14, 2)->nullable()->default(0);
            $table->string('estado', 30)->default('Pendiente');
            $table->dateTime('fecha_creacion')->nullable();
            $table->dateTime('fecha_entrega')->nullable();
            $table->string('hora_entrega', 20)->nullable();
            $table->dateTime('fecha_cancelacion')->nullable();
            $table->char('distribuidor_id', 36)->nullable();
            $table->string('distribuidor_nombre')->nullable();
            $table->text('descripcion')->nullable();
            $table->text('motivo_cancelacion')->nullable();
            $table->string('no_factura', 64)->nullable();
            $table->json('productos_snapshot')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('estado');
            $table->index('distribuidor_id');
            $table->index('cliente_id');
            $table->index('venta_id');
            $table->foreign('venta_id')->references('id')->on('ventas')->nullOnDelete();
            $table->foreign('cliente_id')->references('id')->on('clientes')->nullOnDelete();
            $table->foreign('distribuidor_id')->references('id')->on('usuarios')->nullOnDelete();
        });

        Schema::create('entrega_items', function (Blueprint $table) {
            $table->id();
            $table->char('entrega_id', 36);
            $table->char('producto_id', 36)->nullable();
            $table->string('codigo', 100)->nullable();
            $table->string('nombre')->nullable();
            $table->integer('cantidad')->default(0);
            $table->decimal('precio_unitario', 14, 2)->default(0);
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->timestamps();

            $table->index('entrega_id');
            $table->index('producto_id');
            $table->foreign('entrega_id')->references('id')->on('entregas')->cascadeOnDelete();
            $table->foreign('producto_id')->references('id')->on('productos')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('entrega_items');
        Schema::dropIfExists('entregas');
    }
};
