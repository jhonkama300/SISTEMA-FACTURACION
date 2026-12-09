<?php

namespace App\Policies;

use App\Models\Usuario;

class LiquidacionGastoPolicy extends BasePolicy
{
    protected string $permission = 'liquidaciones';

    public function manage(Usuario $user, string $action): bool
    {
        return $this->allow($user, $action);
    }
}
