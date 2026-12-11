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

        if ($action === 'read' && ($config['read_all'] ?? false)) {
            $allowed = true;
        } elseif ($action === 'read') {
            $grants = $config['read_grants'] ?? [$module];

            $allowed = false;

            foreach ($grants as $grant) {
                if ($user->can($grant) || $user->can($grant.'.read')) {
                    $allowed = true;

                    break;
                }
            }
        } elseif (($config['write_all'] ?? false) && in_array($action, ['create', 'update', 'delete'], true)) {
            $allowed = true;
        } else {
            $allowed = $user->can($module.'.'.$action);

            if (! $allowed) {
                foreach ($config['grants'] ?? [] as $grant) {
                    if ($user->can($grant.'.'.$action)) {
                        $allowed = true;

                        break;
                    }
                }
            }
        }

        if (! $allowed) {
            abort(403, 'No tienes permiso para esta operación.');
        }

        return $next($request);
    }
}
