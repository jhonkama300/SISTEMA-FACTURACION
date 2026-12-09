<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Gasto extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'gastos';

    protected $fillable = [
        'nombre',
        'descripcion',
        'categoria',
        'fecha',
        'valor',
        'proveedor',
        'proveedor_id',
        'numero_comprobante',
        'estado_pago',
        'monto_pagado',
        'saldo_pendiente',
        'es_compra',
        'compra_id',
        'numero_compra',
        'historial_pagos_snapshot',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'fecha' => 'datetime',
            'valor' => 'decimal:2',
            'monto_pagado' => 'decimal:2',
            'saldo_pendiente' => 'decimal:2',
            'es_compra' => 'boolean',
            'historial_pagos_snapshot' => 'array',
        ];
    }

    public function proveedorRelacion(): BelongsTo
    {
        return $this->belongsTo(Proveedor::class, 'proveedor_id');
    }

    public function compra(): BelongsTo
    {
        return $this->belongsTo(Compra::class, 'compra_id');
    }

    public function pagos(): HasMany
    {
        return $this->hasMany(GastoPago::class, 'gasto_id');
    }

    public function comprobantes(): HasMany
    {
        return $this->hasMany(GastoComprobante::class, 'gasto_id');
    }
}
