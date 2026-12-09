<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class CompressJsonResponse
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (! $response instanceof JsonResponse) {
            return $response;
        }

        $aceptaGzip = str_contains(
            (string) $request->header('Accept-Encoding', ''),
            'gzip'
        );

        if (! $aceptaGzip) {
            return $response;
        }

        $contenido = (string) $response->getContent();

        if (strlen($contenido) < 1024) {
            return $response;
        }

        $comprimido = gzencode($contenido, 4);

        if ($comprimido === false) {
            return $response;
        }

        $response->setContent($comprimido);
        $response->headers->set('Content-Encoding', 'gzip');
        $response->headers->set('Content-Length', (string) strlen($comprimido));
        $response->headers->set('Vary', 'Accept-Encoding');

        return $response;
    }
}
