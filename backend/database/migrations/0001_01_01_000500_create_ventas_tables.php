<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('ventas', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('no_venta', 64)->nullable()->unique();
            $table->char('cliente_id', 36)->nullable();
            $table->string('cliente_nombre')->nullable();
            $table->string('poblacion')->nullable();
            $table->decimal('total', 14, 2)->default(0);
            $table->decimal('subtotal', 14, 2)->nullable()->default(0);
            $table->decimal('descuento_total', 14, 2)->nullable()->default(0);
            $table->decimal('descuento_global', 14, 2)->nullable()->default(0);
            $table->dateTime('fecha')->nullable();
            $table->string('vendedor')->nullable();
            $table->char('vendedor_id', 36)->nullable();
            $table->string('vendedor_nombre')->nullable();
            $table->string('estado', 30)->default('activo');
            $table->string('no_factura', 64)->nullable();
            $table->boolean('no_afecta_inventario')->nullable()->default(false);
            $table->string('condicion_pago', 30)->nullable()->default('Contado');
            $table->string('metodo_pago', 30)->nullable()->default('Efectivo');
            $table->json('items_snapshot')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('fecha');
            $table->index('cliente_id');
            $table->index('vendedor_id');
            $table->foreign('cliente_id')->references('id')->on('clientes')->nullOnDelete();
            $table->foreign('vendedor_id')->references('id')->on('usuarios')->nullOnDelete();
        });

        Schema::create('venta_items', function (Blueprint $table) {
            $table->id();
            $table->char('venta_id', 36);
            $table->char('producto_id', 36)->nullable();
            $table->string('codigo', 100)->nullable();
            $table->string('nombre')->nullable();
            $table->integer('cantidad')->default(0);
            $table->decimal('precio_unitario', 14, 2)->default(0);
            $table->decimal('descuento_bruto', 14, 2)->default(0);
            $table->decimal('descuento_porcentaje', 5, 2)->default(0);
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->timestamps();

            $table->index('venta_id');
            $table->index('producto_id');
            $table->foreign('venta_id')->references('id')->on('ventas')->cascadeOnDelete();
            $table->foreign('producto_id')->references('id')->on('productos')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('venta_items');
        Schema::dropIfExists('ventas');
    }
};
