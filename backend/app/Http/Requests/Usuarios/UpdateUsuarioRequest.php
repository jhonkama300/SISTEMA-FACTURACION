<?php

namespace App\Http\Requests\Usuarios;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUsuarioRequest extends FormRequest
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
        $usuario = $this->route('usuario');

        return [
            'identificacion' => [
                'sometimes',
                'required',
                'string',
                'max:64',
                Rule::unique('usuarios', 'identificacion')->ignore($usuario?->id),
            ],
            'nombre' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => [
                'sometimes',
                'required',
                'email',
                'max:255',
                Rule::unique('usuarios', 'email')->ignore($usuario?->id),
            ],
            'telefono' => ['sometimes', 'nullable', 'string', 'max:50', 'regex:/^\d*$/'],
            'password' => ['sometimes', 'nullable', 'string', 'min:6'],
            'rol' => ['sometimes', 'required', 'string', 'exists:roles,name'],
            'estado' => ['sometimes', 'required', Rule::in(['Activo', 'Inactivo'])],
            'foto' => ['sometimes', 'nullable', 'string', 'max:1024'],
        ];
    }

    protected function prepareForValidation(): void
    {
        $data = [];

        if ($this->has('identificacion')) {
            $data['identificacion'] = trim((string) $this->input('identificacion'));
        }

        if ($this->has('nombre')) {
            $data['nombre'] = trim((string) $this->input('nombre'));
        }

        if ($this->has('email')) {
            $data['email'] = strtolower(trim((string) $this->input('email')));
        }

        if ($this->has('password') && $this->input('password') === '') {
            $data['password'] = null;
        }

        $this->merge($data);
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
