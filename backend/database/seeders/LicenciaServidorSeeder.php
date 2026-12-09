<?php

namespace Database\Seeders;

use App\Models\LicenciaServidor;
use Illuminate\Database\Seeder;

class LicenciaServidorSeeder extends Seeder
{
    public function run(): void
    {
        if (LicenciaServidor::query()->exists()) {
            return;
        }

        LicenciaServidor::create([
            'estado' => 'activo',
            'motivo' => '',
            'mensaje_bloqueo' => '',
            'fecha_vencimiento' => now()->addYear()->toDateString(),
            'contacto_nombre' => '',
            'contacto_telefono' => '',
            'contacto_whatsapp' => '',
            'cuenta_bancolombia' => '',
            'cuenta_nequi' => '',
            'cuenta_daviplata' => '',
            'valor_mensual' => 0,
            'referencia_pago' => '',
        ]);
    }
}
