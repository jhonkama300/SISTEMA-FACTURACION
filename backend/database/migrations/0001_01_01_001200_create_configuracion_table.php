<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('configuracion', function (Blueprint $table) {
            $table->char('id', 36)->primary();
            $table->tinyInteger('singleton')->default(1)->unique();
            $table->string('nombre')->nullable();
            $table->string('nit', 50)->nullable();
            $table->string('direccion', 500)->nullable();
            $table->string('telefono', 50)->nullable();
            $table->string('email')->nullable();
            $table->string('sitio_web')->nullable();
            $table->string('ciudad')->nullable();
            $table->string('pais')->nullable();
            $table->string('codigo_postal', 50)->nullable();
            $table->text('descripcion')->nullable();
            $table->longText('logo')->nullable();
            $table->integer('stock_bajo')->nullable()->default(10);
            $table->integer('stock_medio')->nullable()->default(50);
            $table->integer('consecutivo_devolucion')->nullable()->default(0);
            $table->longText('login_media_url')->nullable();
            $table->string('login_media_tipo', 50)->nullable();
            $table->json('factura_config')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('configuracion');
    }
};
