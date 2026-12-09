<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('licencia_servidor', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->tinyInteger('singleton')->default(1)->unique();
            $table->string('estado', 30)->default('activo');
            $table->text('motivo');
            $table->text('mensaje_bloqueo');
            $table->date('fecha_vencimiento')->nullable();
            $table->string('contacto_nombre')->default('');
            $table->string('contacto_telefono', 50)->default('');
            $table->string('contacto_whatsapp', 50)->default('');
            $table->string('cuenta_bancolombia')->default('');
            $table->string('cuenta_nequi')->default('');
            $table->string('cuenta_daviplata')->default('');
            $table->decimal('valor_mensual', 14, 2)->default(0);
            $table->string('referencia_pago')->default('');
            $table->char('updated_by', 36)->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->foreign('updated_by')->references('id')->on('usuarios')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('licencia_servidor');
    }
};
