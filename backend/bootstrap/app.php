<?php

use App\Http\Middleware\SetOrganization;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(api: __DIR__.'/../routes/api.php', health: '/up')
    ->withMiddleware(function (Middleware $middleware): void {
        $proxies = env('TRUSTED_PROXIES', '*');
        $middleware->trustProxies(at: $proxies === '*' ? '*' : explode(',', $proxies));
        $middleware->statefulApi();
        $middleware->alias(['organization' => SetOrganization::class]);
        $middleware->prependToPriorityList(SubstituteBindings::class, SetOrganization::class);
        // Stateful SPA requests retain Laravel's normal CSRF protection.
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request, Throwable $e) => $request->is('api/*'));
        $exceptions->render(function (HttpExceptionInterface $e, Request $request) {
            if (! $request->is('api/*') || $e instanceof ValidationException) {
                return null;
            }
            $status = $e->getStatusCode();
            $message = $status === 404 ? 'The requested resource was not found.' : ($status === 403 ? 'You do not have permission to perform this action.' : $e->getMessage());

            return response()->json(['message' => $message], $status);
        });
    })->create();
