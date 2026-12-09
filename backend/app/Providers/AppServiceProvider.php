<?php

namespace App\Providers;

use App\Support\SuperUser;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        Gate::before(function ($user) {
            return SuperUser::is($user) ? true : null;
        });
    }
}
