<?php

namespace App\Exports;

use App\Models\Venta;
use Illuminate\Database\Eloquent\Builder;
use Maatwebsite\Excel\Concerns\FromQuery;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;

class VentasExport implements FromQuery, ShouldAutoSize, WithHeadings, WithMapping
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function __construct(private readonly array $filters = []) {}

    public function query(): Builder
    {
        $query = Venta::query()->orderByDesc('fecha');

        if (! empty($this->filters['fecha_from'])) {
            $query->where('fecha', '>=', $this->filters['fecha_from']);
        }

        if (! empty($this->filters['fecha_to'])) {
            $query->where('fecha', '<=', $this->filters['fecha_to']);
        }

        if (! empty($this->filters['vendedor_id'])) {
            $query->where('vendedor_id', $this->filters['vendedor_id']);
        }

        if (! empty($this->filters['estado'])) {
            $query->where('estado', $this->filters['estado']);
        }

        return $query;
    }

    /**
     * @return list<array<int, string>>
     */
    public function headings(): array
    {
        return [
            'No. Factura',
            'Fecha',
            'Cliente',
            'Población',
            'Vendedor',
            'Subtotal',
            'Descuentos',
            'Total',
            'Estado',
            'Condición pago',
            'Método pago',
        ];
    }

    /**
     * @return array<int, string|null>
     */
    public function map($venta): array
    {
        return [
            $venta->no_factura,
            $venta->fecha?->format('Y-m-d H:i:s'),
            $venta->cliente_nombre,
            $venta->poblacion,
            $venta->vendedor,
            (float) $venta->subtotal,
            (float) $venta->descuento_total,
            (float) $venta->total,
            $venta->estado,
            $venta->condicion_pago,
            $venta->metodo_pago,
        ];
    }
}
