<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('consecutivos', function (Blueprint $table) {
            $table->string('nombre', 64)->primary();
            $table->bigInteger('ultimo_valor')->default(0);
            $table->tinyInteger('padding')->default(0);
            $table->string('prefijo', 20)->nullable();
            $table->timestamp('updated_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('consecutivos');
    }
};
