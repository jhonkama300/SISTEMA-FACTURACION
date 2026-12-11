<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Autoriza Chrome Private Network Access (PNA): cuando un sitio publico
 * (Vercel) accede al backend por una direccion privada (Tailscale 100.x),
 * Chrome exige el header Access-Control-Allow-Private-Network: true.
 */
class AllowPrivateNetworkAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $response->headers->set('Access-Control-Allow-Private-Network', 'true');

        return $response;
    }
}
