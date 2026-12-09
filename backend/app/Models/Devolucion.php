<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Devolucion extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'devoluciones';

    protected $fillable = [
        'consecutivo',
        'factura_id',
        'no_factura',
        'cliente_id',
        'cliente_nombre',
        'vendedor',
        'total',
        'motivo',
        'estado',
        'creada_por',
        'fecha_creacion',
        'stock_restaurado',
        'fecha_aprobacion',
        'aprobada_por',
        'motivo_rechazo',
        'entrega_id',
        'consecutivo_nota_credito',
        'fecha_nota_credito',
        'productos_snapshot',
    ];

    protected function casts(): array
    {
        return [
            'total' => 'decimal:2',
            'fecha_creacion' => 'datetime',
            'stock_restaurado' => 'boolean',
            'fecha_aprobacion' => 'datetime',
            'fecha_nota_credito' => 'datetime',
            'productos_snapshot' => 'array',
        ];
    }

    public function factura(): BelongsTo
    {
        return $this->belongsTo(Factura::class, 'factura_id');
    }

    public function entrega(): BelongsTo
    {
        return $this->belongsTo(Entrega::class, 'entrega_id');
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class, 'cliente_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(DevolucionItem::class, 'devolucion_id');
    }
}
