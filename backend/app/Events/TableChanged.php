<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

/**
 * Notifica a los clientes conectados que una tabla cambió.
 *
 * Canal público con el nombre de la tabla (ventas, facturas, notificaciones, ...)
 * y evento INSERT_<tabla> / UPDATE_<tabla> / DELETE_<tabla>. No lleva payload:
 * los clientes solo lo usan como disparador para volver a consultar.
 */
class TableChanged implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        private readonly string $table,
        private readonly string $operation,
    ) {}

    /**
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        return [new Channel($this->table)];
    }

    public function broadcastAs(): string
    {
        return strtoupper($this->operation).'_'.strtolower($this->table);
    }
}
