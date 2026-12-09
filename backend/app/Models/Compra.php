<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Compra extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'compras';

    protected $fillable = [
        'numero_compra',
        'proveedor_id',
        'proveedor_nombre',
        'proveedor_empresa',
        'subtotal',
        'iva',
        'total',
        'incluir_iva',
        'fecha',
        'estado',
        'created_by',
        'aprobada_por',
        'aprobada_fecha',
        'rechazado_por',
        'rechazado_fecha',
        'motivo_rechazo',
        'items_snapshot',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'iva' => 'decimal:2',
            'total' => 'decimal:2',
            'incluir_iva' => 'boolean',
            'fecha' => 'datetime',
            'aprobada_fecha' => 'datetime',
            'rechazado_fecha' => 'datetime',
            'items_snapshot' => 'array',
        ];
    }

    public function proveedor(): BelongsTo
    {
        return $this->belongsTo(Proveedor::class, 'proveedor_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(CompraItem::class, 'compra_id');
    }

    public function gastos(): HasMany
    {
        return $this->hasMany(Gasto::class, 'compra_id');
    }
}
