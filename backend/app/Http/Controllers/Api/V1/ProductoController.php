<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Concerns\InteractsWithCatalogs;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalogos\ProductoRequest;
use App\Models\Categoria;
use App\Models\Producto;
use App\Models\Proveedor;

class ProductoController extends Controller
{
    use InteractsWithCatalogs;

    protected function catalogConfig(): array
    {
        return [
            'model' => Producto::class,
            'searchable' => ['nombre', 'codigo', 'codigo_barras', 'categoria', 'proveedor'],
            'with' => ['categoria', 'proveedor'],
            'filters' => ['categoria_id', 'proveedor_id'],
        ];
    }

    public function store(ProductoRequest $request)
    {
        return $this->storeCatalog($request);
    }

    public function update(ProductoRequest $request, Producto $producto)
    {
        return $this->updateCatalog($request, $producto);
    }

    /**
     * @return array<string, mixed>
     */
    protected function snapshots(Producto $record, array $data): array
    {
        $snapshots = [];

        if (array_key_exists('categoria_id', $data)) {
            $categoria = $data['categoria_id'] !== null
                ? Categoria::query()->find($data['categoria_id'])
                : null;

            $snapshots['categoria'] = $categoria?->nombre;
        }

        if (array_key_exists('proveedor_id', $data)) {
            $proveedor = $data['proveedor_id'] !== null
                ? Proveedor::query()->find($data['proveedor_id'])
                : null;

            $snapshots['proveedor'] = $proveedor?->nombre;
        }

        return $snapshots;
    }

    public function show(Producto $producto)
    {
        return $this->showRecord($producto);
    }

    public function destroy(Producto $producto)
    {
        return $this->destroyRecord($producto);
    }
}
