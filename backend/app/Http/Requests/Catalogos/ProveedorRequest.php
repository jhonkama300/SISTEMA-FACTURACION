<?php

namespace App\Http\Requests\Catalogos;

use Illuminate\Foundation\Http\FormRequest;

class ProveedorRequest extends FormRequest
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

        return [
            'nombre' => [$isUpdate ? 'sometimes' : 'required', 'string', 'max:255'],
            'empresa' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:255'],
            'nit' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:50'],
            'telefono' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:50'],
            'email' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'email', 'max:255'],
            'direccion' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:500'],
            'contacto' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:255'],
            'codigo' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:100'],
            'categoria_id' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'exists:categorias,id'],
            'estado' => [$isUpdate ? 'sometimes' : 'nullable', 'string', 'max:30'],
            'deuda' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'numeric', 'min:0'],
            'pedidos' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'integer', 'min:0'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('nombre')) {
            $this->merge(['nombre' => trim((string) $this->input('nombre'))]);
        }

        if ($this->has('email')) {
            $this->merge(['email' => strtolower(trim((string) $this->input('email')))]);
        }
    }
}
