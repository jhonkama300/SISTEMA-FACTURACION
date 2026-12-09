<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('productos', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('codigo', 100)->nullable()->unique();
            $table->string('nombre');
            $table->text('descripcion')->nullable();
            $table->char('categoria_id', 36)->nullable();
            $table->string('categoria')->nullable();
            $table->char('proveedor_id', 36)->nullable();
            $table->string('proveedor')->nullable();
            $table->integer('stock')->default(0);
            $table->decimal('precio_compra', 14, 2)->default(0);
            $table->decimal('precio_venta', 14, 2)->default(0);
            $table->decimal('precio_unitario', 14, 2)->nullable();
            $table->integer('stock_minimo')->default(0);
            $table->integer('stock_medio')->nullable();
            $table->longText('imagen')->nullable();
            $table->string('codigo_barras', 100)->nullable();
            $table->decimal('precio_venta_opcion1', 14, 2)->nullable();
            $table->decimal('precio_venta_opcion2', 14, 2)->nullable();
            $table->decimal('precio_venta_opcion3', 14, 2)->nullable();
            $table->decimal('precio_venta_opcion4', 14, 2)->nullable();
            $table->decimal('porcentaje_comision', 5, 2)->nullable()->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index('categoria_id');
            $table->index('proveedor_id');
            $table->index('nombre');
            $table->foreign('categoria_id')->references('id')->on('categorias')->nullOnDelete();
            $table->foreign('proveedor_id')->references('id')->on('proveedores')->nullOnDelete();
        });

        // Índice único parcial emulado (PostgreSQL: codigo_barras <> '').
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::statement("ALTER TABLE productos ADD COLUMN codigo_barras_unico VARCHAR(100) GENERATED ALWAYS AS (NULLIF(codigo_barras, '')) STORED");
            DB::statement('CREATE UNIQUE INDEX productos_codigo_barras_unique ON productos (codigo_barras_unico)');
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('productos');
    }
};
