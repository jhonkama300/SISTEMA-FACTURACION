<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Concerns\InteractsWithCatalogs;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalogos\ProveedorRequest;
use App\Models\Categoria;
use App\Models\Proveedor;

class ProveedorController extends Controller
{
    use InteractsWithCatalogs;

    protected function catalogConfig(): array
    {
        return [
            'model' => Proveedor::class,
            'searchable' => ['nombre', 'empresa', 'nit', 'contacto', 'codigo'],
            'with' => ['categoria'],
            'filters' => ['estado', 'categoria_id'],
        ];
    }

    public function store(ProveedorRequest $request)
    {
        return $this->storeCatalog($request);
    }

    public function update(ProveedorRequest $request, Proveedor $proveedor)
    {
        return $this->updateCatalog($request, $proveedor);
    }

    /**
     * @return array<string, mixed>
     */
    protected function snapshots(Proveedor $record, array $data): array
    {
        if (! array_key_exists('categoria_id', $data)) {
            return [];
        }

        $categoria = $data['categoria_id'] !== null
            ? Categoria::query()->find($data['categoria_id'])
            : null;

        return ['categoria' => $categoria?->nombre];
    }

    public function show(Proveedor $proveedor)
    {
        return $this->showRecord($proveedor);
    }

    public function destroy(Proveedor $proveedor)
    {
        return $this->destroyRecord($proveedor);
    }
}
