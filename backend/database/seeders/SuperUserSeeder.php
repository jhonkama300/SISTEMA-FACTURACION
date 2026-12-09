<?php

namespace Database\Seeders;

use App\Models\Usuario;
use Illuminate\Database\Seeder;

class SuperUserSeeder extends Seeder
{
    public function run(): void
    {
        $identificacion = env('SUPER_USER_IDENTIFICACION', '1003380205');

        $usuario = Usuario::firstOrCreate(
            ['identificacion' => $identificacion],
            [
                'nombre' => env('SUPER_USER_NOMBRE', 'Ing Jhon Gonzalez Soporte'),
                'email' => env('SUPER_USER_EMAIL', 'jhonkama300@gmail.com'),
                'password' => env('SUPER_USER_PASSWORD', 'ChangeMe123!'),
                'rol' => 'Administrador',
                'estado' => 'Activo',
            ]
        );

        $usuario->forceFill([
            'rol' => 'Administrador',
            'estado' => 'Activo',
        ])->save();

        $usuario->syncRoles(['Administrador']);
    }
}
