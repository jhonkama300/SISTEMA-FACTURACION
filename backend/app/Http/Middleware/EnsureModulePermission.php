<?php

namespace App\Http\Middleware;

use App\Support\SuperUser;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModulePermission
{
    public function handle(Request $request, Closure $next, string $module, string $action = 'read'): Response
    {
        $user = $request->user();

        if (! $user) {
            abort(401, 'No autenticado.');
        }

        if (SuperUser::is($user)) {
            return $next($request);
        }

        $allowed = $action === 'read'
            ? $user->can($module) || $user->can($module.'.read')
            : $user->can($module.'.'.$action);

        if (! $allowed) {
            abort(403, 'No tienes permiso para realizar esta acción.');
        }

        return $next($request);
    }
}
