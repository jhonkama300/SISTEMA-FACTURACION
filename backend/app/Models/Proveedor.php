<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Proveedor extends Model
{
    use HasFactory;
    use HasUuids;
    use SoftDeletes;

    protected $table = 'proveedores';

    protected $fillable = [
        'nombre',
        'empresa',
        'nit',
        'telefono',
        'email',
        'direccion',
        'contacto',
        'codigo',
        'categoria_id',
        'categoria',
        'estado',
        'deuda',
        'pedidos',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'deuda' => 'decimal:2',
            'pedidos' => 'integer',
        ];
    }

    public function categoria(): BelongsTo
    {
        return $this->belongsTo(Categoria::class, 'categoria_id');
    }

    public function productos(): HasMany
    {
        return $this->hasMany(Producto::class, 'proveedor_id');
    }

    public function compras(): HasMany
    {
        return $this->hasMany(Compra::class, 'proveedor_id');
    }

    public function gastos(): HasMany
    {
        return $this->hasMany(Gasto::class, 'proveedor_id');
    }
}
