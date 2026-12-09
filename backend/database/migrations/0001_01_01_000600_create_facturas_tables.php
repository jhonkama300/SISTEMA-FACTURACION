<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('facturas', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->char('venta_id', 36)->nullable();
            $table->string('no_factura', 64)->nullable()->unique();
            $table->dateTime('fecha')->nullable();
            $table->string('nombre_cliente')->nullable();
            $table->string('razon_social')->nullable();
            $table->string('poblacion')->nullable();
            $table->string('direccion', 500)->nullable();
            $table->string('telefono', 50)->nullable();
            $table->string('nit', 50)->nullable();
            $table->decimal('vr_factura', 14, 2)->nullable();
            $table->decimal('total', 14, 2)->nullable();
            $table->decimal('subtotal', 14, 2)->nullable()->default(0);
            $table->decimal('descuento_global', 14, 2)->nullable()->default(0);
            $table->decimal('descuento_total', 14, 2)->nullable()->default(0);
            $table->decimal('iva', 14, 2)->nullable()->default(0);
            $table->boolean('iva_aplicable')->nullable()->default(false);
            $table->string('vendedor')->nullable();
            $table->char('cliente_id', 36)->nullable();
            $table->char('distribuidor_id', 36)->nullable();
            $table->boolean('no_afecta_inventario')->nullable()->default(false);
            $table->boolean('anulada')->nullable()->default(false);
            $table->text('motivo_anulacion')->nullable();
            $table->dateTime('fecha_anulacion')->nullable();
            $table->string('anulada_por')->nullable();
            $table->string('estado', 30)->nullable()->default('Pendiente');
            $table->string('condicion_pago', 30)->nullable()->default('Contado');
            $table->string('metodo_pago', 30)->nullable()->default('Efectivo');
            $table->decimal('abono', 14, 2)->nullable()->default(0);
            $table->string('tipo', 30)->nullable()->default('venta');
            $table->decimal('vr_devolucion', 14, 2)->nullable()->default(0);
            $table->decimal('total_devuelto', 14, 2)->nullable()->default(0);
            $table->string('devolucion_estado', 30)->nullable()->default('Ninguna');
            $table->char('devolucion_id', 36)->nullable();
            $table->boolean('nota_credito_aplicada')->nullable()->default(false);
            $table->dateTime('fecha_nota_credito')->nullable();
            $table->json('productos_snapshot')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('fecha');
            $table->index('venta_id');
            $table->index('cliente_id');
            $table->index('distribuidor_id');
            $table->index('anulada');
            $table->foreign('venta_id')->references('id')->on('ventas')->nullOnDelete();
            $table->foreign('cliente_id')->references('id')->on('clientes')->nullOnDelete();
            $table->foreign('distribuidor_id')->references('id')->on('usuarios')->nullOnDelete();
        });

        Schema::create('factura_items', function (Blueprint $table) {
            $table->id();
            $table->char('factura_id', 36);
            $table->char('producto_id', 36)->nullable();
            $table->string('codigo', 100)->nullable();
            $table->string('referencia', 100)->nullable();
            $table->string('nombre')->nullable();
            $table->text('descripcion')->nullable();
            $table->integer('cantidad')->default(0);
            $table->decimal('precio_unitario', 14, 2)->default(0);
            $table->decimal('vr_venta', 14, 2)->default(0);
            $table->decimal('descuento_bruto', 14, 2)->default(0);
            $table->decimal('descuento_porcentaje', 5, 2)->default(0);
            $table->decimal('subtotal', 14, 2)->default(0);
            $table->decimal('total', 14, 2)->default(0);
            $table->timestamps();

            $table->index('factura_id');
            $table->index('producto_id');
            $table->foreign('factura_id')->references('id')->on('facturas')->cascadeOnDelete();
            $table->foreign('producto_id')->references('id')->on('productos')->nullOnDelete();
        });

        Schema::create('factura_abonos', function (Blueprint $table) {
            $table->id();
            $table->char('factura_id', 36);
            $table->dateTime('fecha');
            $table->decimal('monto', 14, 2);
            $table->string('metodo_pago', 30)->nullable();
            $table->string('referencia')->nullable();
            $table->text('nota')->nullable();
            $table->string('usuario')->nullable();
            $table->char('usuario_id', 36)->nullable();
            $table->timestamps();

            $table->index('factura_id');
            $table->index('fecha');
            $table->foreign('factura_id')->references('id')->on('facturas')->cascadeOnDelete();
            $table->foreign('usuario_id')->references('id')->on('usuarios')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('factura_abonos');
        Schema::dropIfExists('factura_items');
        Schema::dropIfExists('facturas');
    }
};
