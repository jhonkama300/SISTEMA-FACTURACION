<?php

namespace App\Http\Requests\Catalogos;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ProductoRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        $isUpdate = $this->isMethod('PUT') || $this->isMethod('PATCH');
        $producto = $this->route('producto');

        $codigoBarras = [
            $isUpdate ? 'sometimes' : 'nullable',
            'nullable',
            'string',
            'max:100',
            Rule::unique('productos', 'codigo_barras')
                ->ignore($producto?->id)
                ->where(fn ($query) => $query->where('codigo_barras', '!=', '')),
        ];

        return [
            'codigo' => [
                $isUpdate ? 'sometimes' : 'nullable',
                'nullable',
                'string',
                'max:100',
                Rule::unique('productos', 'codigo')->ignore($producto?->id),
            ],
            'nombre' => [$isUpdate ? 'sometimes' : 'required', 'string', 'max:255'],
            'descripcion' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:2000'],
            'categoria_id' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'exists:categorias,id'],
            'proveedor_id' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'exists:proveedores,id'],
            'stock' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'integer', 'min:0'],
            'precio_compra' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'precio_venta' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'precio_unitario' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'stock_minimo' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'integer', 'min:0'],
            'stock_medio' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'integer', 'min:0'],
            'imagen' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:1024'],
            'codigo_barras' => $codigoBarras,
            'precio_venta_opcion1' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'precio_venta_opcion2' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'precio_venta_opcion3' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'precio_venta_opcion4' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'porcentaje_comision' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0', 'max:100'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('nombre')) {
            $this->merge(['nombre' => trim((string) $this->input('nombre'))]);
        }

        if ($this->has('codigo_barras') && $this->input('codigo_barras') === '') {
            $this->merge(['codigo_barras' => null]);
        }
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'codigo.unique' => 'El código ya está registrado.',
            'codigo_barras.unique' => 'El código de barras ya está registrado.',
        ];
    }
}
