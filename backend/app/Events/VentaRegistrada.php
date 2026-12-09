<?php

namespace App\Events;

use App\Models\Venta;
use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class VentaRegistrada implements ShouldBroadcast
{
    use Dispatchable;
    use InteractsWithSockets;
    use SerializesModels;

    public function __construct(public Venta $venta) {}

    /**
     * @return list<Channel>
     */
    public function broadcastOn(): array
    {
        return [
            new Channel('ventas'),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'id' => $this->venta->id,
            'no_factura' => $this->venta->no_factura,
            'total' => (float) $this->venta->total,
            'vendedor' => $this->venta->vendedor,
            'estado' => $this->venta->estado,
        ];
    }

    public function broadcastAs(): string
    {
        return 'venta.registrada';
    }
}
