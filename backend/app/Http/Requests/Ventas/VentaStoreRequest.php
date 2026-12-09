<?php

namespace App\Http\Requests\Ventas;

use Illuminate\Foundation\Http\FormRequest;

class VentaStoreRequest extends FormRequest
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
            'cliente_id' => ['nullable', 'string', 'exists:clientes,id'],
            'fecha' => ['nullable', 'date'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.producto_id' => ['required', 'string', 'exists:productos,id'],
            'items.*.cantidad' => ['required', 'integer', 'min:1'],
            'items.*.precio_unitario' => ['required', 'numeric', 'min:0'],
            'items.*.descuento_porcentaje' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'descuento_global' => ['nullable', 'numeric', 'min:0'],
            'condicion_pago' => ['nullable', 'string', 'max:50'],
            'metodo_pago' => ['nullable', 'string', 'max:50'],
            'no_afecta_inventario' => ['nullable', 'boolean'],
            'vendedor_id' => ['nullable', 'string', 'exists:usuarios,id'],
            'distribuidor_id' => ['nullable', 'string', 'exists:usuarios,id'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'items.required' => 'La venta requiere al menos un producto.',
            'items.*.producto_id.exists' => 'Un producto de la venta no existe.',
            'items.*.cantidad.min' => 'La cantidad debe ser al menos 1.',
        ];
    }
}
