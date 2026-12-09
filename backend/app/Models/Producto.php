<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class Producto extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'productos';

    protected $guarded = ['codigo_barras_unico'];

    protected function casts(): array
    {
        return [
            'stock' => 'integer',
            'precio_compra' => 'decimal:2',
            'precio_venta' => 'decimal:2',
            'precio_unitario' => 'decimal:2',
            'stock_minimo' => 'integer',
            'stock_medio' => 'integer',
            'precio_venta_opcion1' => 'decimal:2',
            'precio_venta_opcion2' => 'decimal:2',
            'precio_venta_opcion3' => 'decimal:2',
            'precio_venta_opcion4' => 'decimal:2',
            'porcentaje_comision' => 'decimal:2',
        ];
    }

    public function categoria(): BelongsTo
    {
        return $this->belongsTo(Categoria::class, 'categoria_id');
    }

    public function proveedor(): BelongsTo
    {
        return $this->belongsTo(Proveedor::class, 'proveedor_id');
    }
}
