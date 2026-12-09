<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GastoComprobante extends Model
{
    use HasFactory;

    protected $table = 'gasto_comprobantes';

    protected $fillable = [
        'gasto_id',
        'nombre',
        'url',
        'storage_key',
        'tipo',
        'tamanio',
    ];

    protected function casts(): array
    {
        return [
            'tamanio' => 'integer',
        ];
    }

    public function gasto(): BelongsTo
    {
        return $this->belongsTo(Gasto::class, 'gasto_id');
    }
}
