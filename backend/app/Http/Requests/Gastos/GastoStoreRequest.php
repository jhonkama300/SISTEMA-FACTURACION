<?php

namespace App\Http\Requests\Gastos;

use Illuminate\Foundation\Http\FormRequest;

class GastoStoreRequest extends FormRequest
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
        return [
            'nombre' => ['required', 'string', 'max:255'],
            'descripcion' => ['nullable', 'string', 'max:2000'],
            'categoria' => ['nullable', 'string', 'max:255'],
            'fecha' => ['nullable', 'date'],
            'valor' => ['required', 'numeric', 'min:0.01'],
            'proveedor_id' => ['nullable', 'string', 'exists:proveedores,id'],
            'numero_comprobante' => ['nullable', 'string', 'max:100'],
        ];
    }
}
