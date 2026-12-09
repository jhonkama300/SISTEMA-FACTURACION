<?php

namespace App\Policies;

use App\Models\Usuario;
use App\Support\SuperUser;
use Illuminate\Database\Eloquent\Model;

abstract class BasePolicy
{
    protected string $permission = 'dashboard';

    public function viewAny(Usuario $user): bool
    {
        return $this->allow($user, 'read');
    }

    public function view(Usuario $user, Model $model): bool
    {
        return $this->allow($user, 'read');
    }

    public function create(Usuario $user): bool
    {
        return $this->allow($user, 'create');
    }

    public function update(Usuario $user, Model $model): bool
    {
        return $this->allow($user, 'update');
    }

    public function delete(Usuario $user, Model $model): bool
    {
        return $this->allow($user, 'delete');
    }

    public function restore(Usuario $user, Model $model): bool
    {
        return $this->allow($user, 'delete');
    }

    public function forceDelete(Usuario $user, Model $model): bool
    {
        return $this->allow($user, 'delete');
    }

    protected function allow(Usuario $user, string $action): bool
    {
        if (SuperUser::is($user)) {
            return true;
        }

        if ($action === 'read') {
            return $user->can($this->permission)
                || $user->can($this->permission.'.read');
        }

        return $user->can($this->permission.'.'.$action);
    }
}
