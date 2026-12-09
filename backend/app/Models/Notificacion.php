<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Notificacion extends Model
{
    use HasFactory;
    use HasUuids;

    protected $table = 'notificaciones';

    const UPDATED_AT = null;

    protected $fillable = [
        'titulo',
        'mensaje',
        'tipo',
        'leida',
        'usuario_id',
        'link',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'leida' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    public function usuario(): BelongsTo
    {
        return $this->belongsTo(Usuario::class, 'usuario_id');
    }
}
