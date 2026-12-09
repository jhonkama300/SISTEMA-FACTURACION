<?php

namespace App\Support;

use App\Models\Consecutivo;
use Illuminate\Support\Facades\DB;

class ConsecutivoService
{
    /**
     * Reserva y devuelve el siguiente consecutivo con su formato
     * (por ejemplo `FAC-989086`). Usa bloqueo de fila para evitar
     * duplicados con concurrencia.
     */
    public static function next(string $nombre): string
    {
        return DB::transaction(function () use ($nombre): string {
            $consecutivo = Consecutivo::query()
                ->where('nombre', $nombre)
                ->lockForUpdate()
                ->firstOrFail();

            $consecutivo->ultimo_valor += 1;
            $consecutivo->updated_at = now();
            $consecutivo->save();

            $valor = (string) $consecutivo->ultimo_valor;

            if ($consecutivo->padding > 0) {
                $valor = str_pad($valor, $consecutivo->padding, '0', STR_PAD_LEFT);
            }

            return ($consecutivo->prefijo ?? '').$valor;
        });
    }
}
