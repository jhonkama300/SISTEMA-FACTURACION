<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gastos', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('nombre');
            $table->text('descripcion')->nullable();
            $table->string('categoria', 100)->nullable();
            $table->dateTime('fecha')->nullable();
            $table->decimal('valor', 14, 2)->default(0);
            $table->string('proveedor')->nullable();
            $table->char('proveedor_id', 36)->nullable();
            $table->string('numero_comprobante', 100)->nullable();
            $table->string('estado_pago', 30)->default('Pendiente');
            $table->decimal('monto_pagado', 14, 2)->nullable()->default(0);
            $table->decimal('saldo_pendiente', 14, 2)->nullable()->default(0);
            $table->boolean('es_compra')->nullable()->default(false);
            $table->char('compra_id', 36)->nullable();
            $table->string('numero_compra', 64)->nullable();
            $table->json('historial_pagos_snapshot')->nullable();
            $table->string('created_by')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('estado_pago');
            $table->index('proveedor_id');
            $table->index('compra_id');
            $table->index('fecha');
            $table->index('es_compra');
            $table->foreign('proveedor_id')->references('id')->on('proveedores')->nullOnDelete();
            $table->foreign('compra_id')->references('id')->on('compras')->nullOnDelete();
        });

        Schema::create('gasto_pagos', function (Blueprint $table) {
            $table->id();
            $table->char('gasto_id', 36);
            $table->dateTime('fecha');
            $table->decimal('monto', 14, 2);
            $table->text('nota')->nullable();
            $table->string('usuario')->nullable();
            $table->char('usuario_id', 36)->nullable();
            $table->timestamps();

            $table->index('gasto_id');
            $table->index('fecha');
            $table->foreign('gasto_id')->references('id')->on('gastos')->cascadeOnDelete();
            $table->foreign('usuario_id')->references('id')->on('usuarios')->nullOnDelete();
        });

        Schema::create('gasto_comprobantes', function (Blueprint $table) {
            $table->id();
            $table->char('gasto_id', 36);
            $table->string('nombre')->nullable();
            $table->string('url', 1024);
            $table->string('storage_key', 1024)->nullable();
            $table->string('tipo', 100)->nullable();
            $table->bigInteger('tamanio')->nullable();
            $table->timestamps();

            $table->index('gasto_id');
            $table->foreign('gasto_id')->references('id')->on('gastos')->cascadeOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('gasto_comprobantes');
        Schema::dropIfExists('gasto_pagos');
        Schema::dropIfExists('gastos');
    }
};
