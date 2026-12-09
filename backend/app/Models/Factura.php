<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Factura extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'facturas';

    protected $fillable = [
        'venta_id',
        'no_factura',
        'fecha',
        'nombre_cliente',
        'razon_social',
        'poblacion',
        'direccion',
        'telefono',
        'nit',
        'vr_factura',
        'total',
        'subtotal',
        'descuento_global',
        'descuento_total',
        'iva',
        'iva_aplicable',
        'vendedor',
        'cliente_id',
        'distribuidor_id',
        'no_afecta_inventario',
        'anulada',
        'motivo_anulacion',
        'fecha_anulacion',
        'anulada_por',
        'estado',
        'condicion_pago',
        'metodo_pago',
        'abono',
        'tipo',
        'vr_devolucion',
        'total_devuelto',
        'devolucion_estado',
        'devolucion_id',
        'nota_credito_aplicada',
        'fecha_nota_credito',
        'productos_snapshot',
    ];

    protected function casts(): array
    {
        return [
            'fecha' => 'datetime',
            'fecha_anulacion' => 'datetime',
            'fecha_nota_credito' => 'datetime',
            'vr_factura' => 'decimal:2',
            'total' => 'decimal:2',
            'subtotal' => 'decimal:2',
            'descuento_global' => 'decimal:2',
            'descuento_total' => 'decimal:2',
            'iva' => 'decimal:2',
            'iva_aplicable' => 'boolean',
            'no_afecta_inventario' => 'boolean',
            'anulada' => 'boolean',
            'abono' => 'decimal:2',
            'vr_devolucion' => 'decimal:2',
            'total_devuelto' => 'decimal:2',
            'nota_credito_aplicada' => 'boolean',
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
        return $this->hasMany(FacturaItem::class, 'factura_id');
    }

    public function abonos(): HasMany
    {
        return $this->hasMany(FacturaAbono::class, 'factura_id');
    }

    public function devoluciones(): HasMany
    {
        return $this->hasMany(Devolucion::class, 'factura_id');
    }
}
