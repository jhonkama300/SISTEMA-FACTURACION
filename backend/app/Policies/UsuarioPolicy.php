<?php

namespace App\Policies;

use App\Models\Usuario;

class UsuarioPolicy extends BasePolicy
{
    protected string $permission = 'usuarios';

    public function manageRoles(Usuario $user, string $action): bool
    {
        return $this->allow($user, $action);
    }
}
