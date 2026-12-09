<?php

namespace App\Http\Requests\Devoluciones;

use Illuminate\Foundation\Http\FormRequest;

class DevolucionStoreRequest extends FormRequest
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
            'factura_id' => ['required', 'string', 'exists:facturas,id'],
            'motivo' => ['nullable', 'string', 'max:1000'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.producto_id' => ['required', 'string', 'exists:productos,id'],
            'items.*.cantidad_devuelta' => ['required', 'integer', 'min:1'],
            'items.*.motivo' => ['nullable', 'string', 'max:500'],
            'items.*.precio_unitario' => ['nullable', 'numeric', 'min:0'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.required' => 'La devolución requiere al menos un producto.',
        ];
    }
}
