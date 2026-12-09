<?php

namespace App\Http\Requests\Roles;

use App\Support\ViewPermissions;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreRoleRequest extends FormRequest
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
            'name' => ['required', 'string', 'max:255', Rule::unique('roles', 'name')->where('guard_name', 'web')],
            'description' => ['nullable', 'string', 'max:1000'],
            'allowed_views' => ['nullable', 'array'],
            'allowed_views.*' => ['string', 'max:255', 'in:'.self::allowedViewKeys()],
        ];
    }

    public static function allowedViewKeys(): string
    {
        $keys = [];

        foreach (ViewPermissions::APP_VIEWS as $view => $hasCrud) {
            $keys[] = $view;

            if ($hasCrud) {
                foreach (['create', 'update', 'delete'] as $action) {
                    $keys[] = $view.':'.$action;
                }
            }
        }

        return implode(',', $keys);
    }

    protected function prepareForValidation(): void
    {
        $this->merge(['name' => trim((string) $this->input('name'))]);
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'name.unique' => 'Ya existe un rol con ese nombre.',
            'allowed_views.*.in' => 'Una de las vistas no es válida.',
        ];
    }
}
