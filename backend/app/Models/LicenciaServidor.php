<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LicenciaServidor extends Model
{
    use HasFactory;
    use HasUuids;

    protected $table = 'licencia_servidor';

    const CREATED_AT = null;

    protected $fillable = [
        'estado',
        'motivo',
        'mensaje_bloqueo',
        'fecha_vencimiento',
        'contacto_nombre',
        'contacto_telefono',
        'contacto_whatsapp',
        'cuenta_bancolombia',
        'cuenta_nequi',
        'cuenta_daviplata',
        'valor_mensual',
        'referencia_pago',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'fecha_vencimiento' => 'date',
            'valor_mensual' => 'decimal:2',
        ];
    }

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'updated_by');
    }
}
