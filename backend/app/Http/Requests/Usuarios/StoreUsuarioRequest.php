<?php

namespace App\Http\Requests\Usuarios;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUsuarioRequest extends FormRequest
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
            'identificacion' => ['required', 'string', 'max:64', 'unique:usuarios,identificacion'],
            'nombre' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:usuarios,email'],
            'telefono' => ['nullable', 'string', 'max:50', 'regex:/^\d*$/'],
            'password' => ['required', 'string', 'min:6'],
            'rol' => ['required', 'string', 'exists:roles,name'],
            'estado' => ['required', Rule::in(['Activo', 'Inactivo'])],
            'foto' => ['nullable', 'string', 'max:1024'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $this->merge([
            'identificacion' => trim((string) $this->input('identificacion')),
            'nombre' => trim((string) $this->input('nombre')),
            'email' => strtolower(trim((string) $this->input('email'))),
        ]);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'identificacion.unique' => 'La identificación ya está registrada.',
            'email.unique' => 'El correo ya está registrado.',
            'password.min' => 'La contraseña debe tener al menos 6 caracteres.',
            'telefono.regex' => 'El teléfono debe contener solo números.',
        ];
    }
}
