<?php

namespace App\Http\Middleware;

use App\Support\DbTables;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class DbModulePermission
{
    public function handle(Request $request, Closure $next, string $action): Response
    {
        $table = (string) $request->route('table');
        $config = DbTables::config($table);

        if ($config === null) {
            abort(404, 'Tabla no soportada.');
        }

        $user = $request->user();

        if (! $user) {
            abort(401, 'No autenticado.');
        }

        $module = $config['module'];

        $allowed = $action === 'read' && ($config['read_all'] ?? false)
            ? true
            : ($action === 'read'
                ? $user->can($module) || $user->can($module.'.read')
                : $user->can($module.'.'.$action));

        if (! $allowed) {
            abort(403, 'No tienes permiso para esta operación.');
        }

        return $next($request);
    }
}
