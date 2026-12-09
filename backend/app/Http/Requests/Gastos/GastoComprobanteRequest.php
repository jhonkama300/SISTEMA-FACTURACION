<?php

namespace App\Http\Requests\Gastos;

use Illuminate\Foundation\Http\FormRequest;

class GastoComprobanteRequest extends FormRequest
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
            'nombre' => ['nullable', 'string', 'max:255'],
            'url' => ['required_without:file', 'nullable', 'string', 'max:1024'],
            'storage_key' => ['nullable', 'string', 'max:1024'],
            'tipo' => ['nullable', 'string', 'max:100'],
            'file' => ['required_without:url', 'nullable', 'file', 'max:10240', 'mimes:jpg,jpeg,png,webp,pdf'],
        ];
    }
}
