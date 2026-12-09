<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Entrega extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'entregas';

    protected $fillable = [
        'consecutivo',
        'venta_id',
        'cliente_id',
        'cliente_nombre',
        'cliente_poblacion',
        'cliente_direccion',
        'cliente_telefono',
        'cliente_negocio',
        'total',
        'total_devuelto',
        'estado',
        'fecha_creacion',
        'fecha_entrega',
        'hora_entrega',
        'fecha_cancelacion',
        'distribuidor_id',
        'distribuidor_nombre',
        'descripcion',
        'motivo_cancelacion',
        'no_factura',
        'productos_snapshot',
    ];

    protected function casts(): array
    {
        return [
            'total' => 'decimal:2',
            'total_devuelto' => 'decimal:2',
            'fecha_creacion' => 'datetime',
            'fecha_entrega' => 'datetime',
            'fecha_cancelacion' => 'datetime',
            'productos_snapshot' => 'array',
        ];
    }

    public function venta(): BelongsTo
    {
        return $this->belongsTo(Venta::class, 'venta_id');
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class, 'cliente_id');
    }

    public function distribuidor(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'distribuidor_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(EntregaItem::class, 'entrega_id');
    }

    public function devoluciones(): HasMany
    {
        return $this->hasMany(Devolucion::class, 'entrega_id');
    }
}
