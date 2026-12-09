<?php

namespace Database\Seeders;

use App\Models\Configuracion;
use Illuminate\Database\Seeder;

class ConfiguracionSeeder extends Seeder
{
    public function run(): void
    {
        if (Configuracion::query()->exists()) {
            return;
        }

        Configuracion::create([
            'nombre' => env('APP_NAME', 'Facturacion'),
            'stock_bajo' => 10,
            'stock_medio' => 50,
            'consecutivo_devolucion' => 1983,
            'factura_config' => [
                'mostrar_iva' => false,
                'iva_porcentaje' => 19,
                'nota_pie' => '',
            ],
        ]);
    }
}
