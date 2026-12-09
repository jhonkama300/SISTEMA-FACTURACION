<?php

namespace Database\Seeders;

use App\Models\Consecutivo;
use Illuminate\Database\Seeder;

class ConsecutivoSeeder extends Seeder
{
    public function run(): void
    {
        $consecutivos = [
            ['nombre' => 'facturas', 'ultimo_valor' => 989085, 'padding' => 6, 'prefijo' => 'FAC-'],
            ['nombre' => 'entregas', 'ultimo_valor' => 5152, 'padding' => 3, 'prefijo' => 'ENT-'],
            ['nombre' => 'devoluciones', 'ultimo_valor' => 1983, 'padding' => 3, 'prefijo' => 'DEV-'],
        ];

        foreach ($consecutivos as $consecutivo) {
            Consecutivo::updateOrCreate(
                ['nombre' => $consecutivo['nombre']],
                $consecutivo + ['updated_at' => now()]
            );
        }
    }
}
