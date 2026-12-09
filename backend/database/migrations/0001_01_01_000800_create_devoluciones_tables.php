<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('devoluciones', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('consecutivo', 64)->unique();
            $table->char('factura_id', 36);
            $table->string('no_factura', 64);
            $table->char('cliente_id', 36)->nullable();
            $table->string('cliente_nombre')->default('');
            $table->string('vendedor')->default('');
            $table->decimal('total', 14, 2)->default(0);
            $table->text('motivo')->nullable();
            $table->string('estado', 30)->default('Pendiente');
            $table->string('creada_por')->nullable();
            $table->dateTime('fecha_creacion');
            $table->boolean('stock_restaurado')->default(false);
            $table->dateTime('fecha_aprobacion')->nullable();
            $table->string('aprobada_por')->nullable();
            $table->text('motivo_rechazo')->nullable();
            $table->char('entrega_id', 36)->nullable();
            $table->string('consecutivo_nota_credito', 64)->nullable();
            $table->dateTime('fecha_nota_credito')->nullable();
            $table->json('productos_snapshot')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('factura_id');
            $table->index('entrega_id');
            $table->index('cliente_id');
            $table->index('estado');
            $table->index('fecha_creacion');
            $table->foreign('factura_id')->references('id')->on('facturas')->restrictOnDelete();
            $table->foreign('entrega_id')->references('id')->on('entregas')->nullOnDelete();
            $table->foreign('cliente_id')->references('id')->on('clientes')->nullOnDelete();
        });

        Schema::create('devolucion_items', function (Blueprint $table) {
            $table->id();
            $table->char('devolucion_id', 36);
            $table->char('producto_id', 36)->nullable();
            $table->string('codigo', 100)->nullable();
            $table->string('nombre')->nullable();
            $table->text('motivo')->nullable();
            $table->integer('cantidad_original')->default(0);
            $table->integer('cantidad_devuelta')->default(0);
            $table->decimal('precio_unitario', 14, 2)->default(0);
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->timestamps();

            $table->index('devolucion_id');
            $table->index('producto_id');
            $table->foreign('devolucion_id')->references('id')->on('devoluciones')->cascadeOnDelete();
            $table->foreign('producto_id')->references('id')->on('productos')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('devolucion_items');
        Schema::dropIfExists('devoluciones');
    }
};
