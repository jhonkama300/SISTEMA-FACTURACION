<?php

namespace App\Exports;

use App\Models\Producto;
use Illuminate\Database\Eloquent\Builder;
use Maatwebsite\Excel\Concerns\FromQuery;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;

class InventarioExport implements FromQuery, ShouldAutoSize, WithHeadings, WithMapping
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function __construct(private readonly array $filters = []) {}

    public function query(): Builder
    {
        $query = Producto::query()->orderBy('nombre');

        if (! empty($this->filters['categoria_id'])) {
            $query->where('categoria_id', $this->filters['categoria_id']);
        }

        if (! empty($this->filters['proveedor_id'])) {
            $query->where('proveedor_id', $this->filters['proveedor_id']);
        }

        if ($this->filters['solo_bajo_stock'] ?? false) {
            $query->whereColumn('stock', '<=', 'stock_minimo');
        }

        return $query;
    }

    /**
     * @return list<array<int, string>>
     */
    public function headings(): array
    {
        return [
            'Código',
            'Nombre',
            'Categoría',
            'Proveedor',
            'Stock',
            'Stock mínimo',
            'Precio compra',
            'Precio venta',
            'Valor inventario',
            'Código de barras',
        ];
    }

    /**
     * @return array<int, string|null>
     */
    public function map($producto): array
    {
        return [
            $producto->codigo,
            $producto->nombre,
            $producto->categoria,
            $producto->proveedor,
            (int) $producto->stock,
            (int) $producto->stock_minimo,
            (float) $producto->precio_compra,
            (float) $producto->precio_venta,
            round((float) $producto->stock * (float) $producto->precio_compra, 2),
            $producto->codigo_barras,
        ];
    }
}
