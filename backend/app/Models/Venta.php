<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

class Venta extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'ventas';

    protected $fillable = [
        'no_venta',
        'cliente_id',
        'cliente_nombre',
        'poblacion',
        'total',
        'subtotal',
        'descuento_total',
        'descuento_global',
        'fecha',
        'vendedor',
        'vendedor_id',
        'vendedor_nombre',
        'estado',
        'no_factura',
        'no_afecta_inventario',
        'condicion_pago',
        'metodo_pago',
        'items_snapshot',
    ];

    protected function casts(): array
    {
        return [
            'total' => 'decimal:2',
            'subtotal' => 'decimal:2',
            'descuento_total' => 'decimal:2',
            'descuento_global' => 'decimal:2',
            'fecha' => 'datetime',
            'no_afecta_inventario' => 'boolean',
            'items_snapshot' => 'array',
        ];
    }

    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class, 'cliente_id');
    }

    public function vendedorUsuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'vendedor_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(VentaItem::class, 'venta_id');
    }

    public function factura(): HasOne
    {
        return $this->hasOne(Factura::class, 'venta_id');
    }

    public function entregas(): HasMany
    {
        return $this->hasMany(Entrega::class, 'venta_id');
    }
}
