<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Concerns\InteractsWithCatalogs;
use App\Http\Controllers\Controller;
use App\Http\Requests\Catalogos\CategoriaRequest;
use App\Models\Categoria;

class CategoriaController extends Controller
{
    use InteractsWithCatalogs;

    protected function catalogConfig(): array
    {
        return [
            'model' => Categoria::class,
            'searchable' => ['nombre'],
        ];
    }

    public function store(CategoriaRequest $request)
    {
        return $this->storeCatalog($request);
    }

    public function update(CategoriaRequest $request, Categoria $categoria)
    {
        return $this->updateCatalog($request, $categoria);
    }

    public function show(Categoria $categoria)
    {
        return $this->showRecord($categoria);
    }

    public function destroy(Categoria $categoria)
    {
        return $this->destroyRecord($categoria);
    }
}
