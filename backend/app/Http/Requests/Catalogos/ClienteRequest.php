<?php

namespace App\Http\Requests\Catalogos;

use Illuminate\Foundation\Http\FormRequest;

class ClienteRequest extends FormRequest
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
            'codigo' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:100'],
            'poblacion' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:255'],
            'nombre' => [$isUpdate ? 'sometimes' : 'required', 'string', 'max:255'],
            'negocio' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:255'],
            'direccion' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:500'],
            'telefono' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:50'],
            'nit' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'max:50'],
            'vendedor_id' => [$isUpdate ? 'sometimes' : 'nullable', 'nullable', 'string', 'exists:usuarios,id'],
            'estado' => [$isUpdate ? 'sometimes' : 'nullable', 'string', 'max:30'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'nombre' => trim((string) $this->input('nombre')),
        ]);
    }
}
