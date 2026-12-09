<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class LiquidacionGasto extends Model
{
    use HasFactory;
    use HasUuids;

    protected $table = 'liquidaciones_gastos';

    protected $fillable = [
        'vendedor',
        'fecha',
        'gastos_viaje',
        'descuento_salud',
        'descuento_vendedor',
        'efectivo_recibido',
    ];

    protected function casts(): array
    {
        return [
            'fecha' => 'date',
            'gastos_viaje' => 'decimal:2',
            'descuento_salud' => 'decimal:2',
            'descuento_vendedor' => 'decimal:2',
            'efectivo_recibido' => 'decimal:2',
        ];
    }
}
