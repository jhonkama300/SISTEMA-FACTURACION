<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('liquidaciones_gastos', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->string('vendedor');
            $table->date('fecha');
            $table->decimal('gastos_viaje', 14, 2)->default(0);
            $table->decimal('descuento_salud', 14, 2)->default(0);
            $table->decimal('descuento_vendedor', 14, 2)->nullable()->default(0);
            $table->decimal('efectivo_recibido', 14, 2)->nullable()->default(0);
            $table->timestamps();

            $table->unique(['vendedor', 'fecha']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('liquidaciones_gastos');
    }
};
