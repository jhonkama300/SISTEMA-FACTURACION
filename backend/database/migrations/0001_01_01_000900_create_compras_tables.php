<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('compras', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('numero_compra', 64)->nullable()->unique();
            $table->char('proveedor_id', 36)->nullable();
            $table->string('proveedor_nombre')->nullable();
            $table->string('proveedor_empresa')->nullable();
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('iva', 14, 2)->default(0);
            $table->decimal('total', 14, 2)->default(0);
            $table->boolean('incluir_iva')->default(false);
            $table->dateTime('fecha')->nullable();
            $table->string('estado', 30)->default('Pendiente');
            $table->string('created_by')->nullable();
            $table->string('aprobada_por')->nullable();
            $table->dateTime('aprobada_fecha')->nullable();
            $table->string('rechazado_por')->nullable();
            $table->dateTime('rechazado_fecha')->nullable();
            $table->text('motivo_rechazo')->nullable();
            $table->json('items_snapshot')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('estado');
            $table->index('fecha');
            $table->index('proveedor_id');
            $table->foreign('proveedor_id')->references('id')->on('proveedores')->nullOnDelete();
        });

        Schema::create('compra_items', function (Blueprint $table) {
            $table->id();
            $table->char('compra_id', 36);
            $table->char('producto_id', 36)->nullable();
            $table->string('codigo', 100)->nullable();
            $table->string('nombre')->nullable();
            $table->integer('cantidad')->default(0);
            $table->decimal('precio_unitario', 14, 2)->default(0);
            $table->decimal('descuento', 14, 2)->default(0);
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('total', 14, 2)->default(0);
            $table->timestamps();

            $table->index('compra_id');
            $table->index('producto_id');
            $table->foreign('compra_id')->references('id')->on('compras')->cascadeOnDelete();
            $table->foreign('producto_id')->references('id')->on('productos')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('compra_items');
        Schema::dropIfExists('compras');
    }
};
