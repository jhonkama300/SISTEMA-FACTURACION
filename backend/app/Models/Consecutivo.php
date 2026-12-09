<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Consecutivo extends Model
{
    protected $table = 'consecutivos';

    protected $primaryKey = 'nombre';

    public $incrementing = false;

    protected $keyType = 'string';

    const CREATED_AT = null;

    protected $fillable = [
        'nombre',
        'ultimo_valor',
        'padding',
        'prefijo',
    ];

    protected function casts(): array
    {
        return [
            'ultimo_valor' => 'integer',
            'padding' => 'integer',
        ];
    }
}
