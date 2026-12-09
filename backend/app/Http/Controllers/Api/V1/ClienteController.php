<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Concerns\InteractsWithCatalogs;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalogos\ClienteRequest;
use App\Models\Cliente;
use App\Models\Usuario;

class ClienteController extends Controller
{
    use InteractsWithCatalogs;

    protected function catalogConfig(): array
    {
        return [
            'model' => Cliente::class,
            'searchable' => ['nombre', 'codigo', 'nit', 'telefono', 'vendedor'],
            'with' => ['vendedor'],
            'filters' => ['estado', 'vendedor_id'],
        ];
    }

    public function store(ClienteRequest $request)
    {
        return $this->storeCatalog($request);
    }

    public function update(ClienteRequest $request, Cliente $cliente)
    {
        return $this->updateCatalog($request, $cliente);
    }

    /**
     * @return array<string, mixed>
     */
    protected function snapshots(Cliente $record, array $data): array
    {
        if (! array_key_exists('vendedor_id', $data)) {
            return [];
        }

        $vendedor = $data['vendedor_id'] !== null
            ? Usuario::query()->find($data['vendedor_id'])
            : null;

        return ['vendedor' => $vendedor?->nombre];
    }

    public function show(Cliente $cliente)
    {
        return $this->showRecord($cliente);
    }

    public function destroy(Cliente $cliente)
    {
        return $this->destroyRecord($cliente);
    }
}
