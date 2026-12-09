<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Configuracion extends Model
{
    use HasFactory;
    use HasUuids;

    protected $table = 'configuracion';

    protected $fillable = [
        'nombre',
        'nit',
        'direccion',
        'telefono',
        'email',
        'sitio_web',
        'ciudad',
        'pais',
        'codigo_postal',
        'descripcion',
        'logo',
        'stock_bajo',
        'stock_medio',
        'consecutivo_devolucion',
        'login_media_url',
        'login_media_tipo',
        'factura_config',
    ];

    protected function casts(): array
    {
        return [
            'stock_bajo' => 'integer',
            'stock_medio' => 'integer',
            'consecutivo_devolucion' => 'integer',
            'factura_config' => 'array',
        ];
    }
}
