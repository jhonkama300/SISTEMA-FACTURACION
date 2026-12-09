<?php

namespace App\Support;

use App\Models\Usuario;

class SuperUser
{
    public static function identificacion(): string
    {
        return (string) config('app.super_user_identificacion');
    }

    public static function isIdentificacion(?string $identificacion): bool
    {
        return $identificacion !== null
            && trim($identificacion) === self::identificacion();
    }

    public static function is(?Usuario $usuario): bool
    {
        return $usuario instanceof Usuario
            && self::isIdentificacion($usuario->identificacion);
    }
}
