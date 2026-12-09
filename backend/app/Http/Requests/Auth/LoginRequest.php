<?php

namespace App\Http\Requests\Auth;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, string>>
     */
    public function rules(): array
    {
        return [
            'identificacion' => ['required', 'string', 'max:64'],
            'password' => ['required', 'string'],
            'device_name' => ['sometimes', 'string', 'max:255'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('identificacion')) {
            $this->merge([
                'identificacion' => trim((string) $this->input('identificacion')),
            ]);
        }
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'identificacion.required' => 'La identificación es obligatoria.',
            'password.required' => 'La contraseña es obligatoria.',
        ];
    }
}
