<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FacturaAbono extends Model
{
    use HasFactory;

    protected $table = 'factura_abonos';

    protected $fillable = [
        'factura_id',
        'fecha',
        'monto',
        'metodo_pago',
        'referencia',
        'nota',
        'usuario',
        'usuario_id',
    ];

    protected function casts(): array
    {
        return [
            'fecha' => 'datetime',
            'monto' => 'decimal:2',
        ];
    }

    public function factura(): BelongsTo
    {
        return $this->belongsTo(Factura::class, 'factura_id');
    }

    public function usuarioUsuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'usuario_id');
    }
}
