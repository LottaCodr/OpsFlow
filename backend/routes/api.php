<?php

use App\Http\Controllers\ActivityController;
use App\Http\Controllers\ApprovalController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\InvitationController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\OrganizationController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TeamController;
use Illuminate\Support\Facades\Route;

Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'OpsFlow API', 'version' => '1.0.0']));
Route::prefix('v1')->group(function (): void {
    Route::middleware('throttle:auth')->group(function (): void {
        Route::post('/auth/login', [AuthController::class, 'login']);
        Route::post('/auth/register', [AuthController::class, 'register']);
        Route::post('/auth/token', [AuthController::class, 'token']);
    });
    Route::post('/auth/demo', [AuthController::class, 'demo'])->middleware('throttle:demo');
    Route::middleware('auth:sanctum')->group(function (): void {
        Route::get('/auth/me', [AuthController::class, 'me']);
        Route::post('/auth/logout', [AuthController::class, 'logout']);
        Route::get('/organizations', [OrganizationController::class, 'index']);
        Route::post('/organizations', [OrganizationController::class, 'store']);
        Route::post('/invitations/accept', [InvitationController::class, 'accept']);
        Route::prefix('organizations/{organization}')->middleware('organization')->group(function (): void {
            Route::get('/', [OrganizationController::class, 'show']);
            Route::patch('/', [OrganizationController::class, 'update']);
            Route::get('/dashboard', [DashboardController::class, 'show']);
            Route::get('/export/tasks', [DashboardController::class, 'export']);
            Route::get('/projects', [ProjectController::class, 'index']);
            Route::post('/projects', [ProjectController::class, 'store']);
            Route::get('/projects/{project}', [ProjectController::class, 'show']);
            Route::patch('/projects/{project}', [ProjectController::class, 'update']);
            Route::delete('/projects/{project}', [ProjectController::class, 'destroy']);
            Route::get('/tasks', [TaskController::class, 'index']);
            Route::post('/tasks', [TaskController::class, 'store']);
            Route::get('/tasks/{task}', [TaskController::class, 'show']);
            Route::patch('/tasks/{task}', [TaskController::class, 'update']);
            Route::delete('/tasks/{task}', [TaskController::class, 'destroy']);
            Route::get('/tasks/{task}/comments', [TaskController::class, 'comments']);
            Route::post('/tasks/{task}/comments', [TaskController::class, 'comment']);
            Route::patch('/tasks/{task}/comments/{comment}', [TaskController::class, 'updateComment']);
            Route::delete('/tasks/{task}/comments/{comment}', [TaskController::class, 'destroyComment']);
            Route::get('/approvals', [ApprovalController::class, 'index']);
            Route::post('/approvals', [ApprovalController::class, 'store']);
            Route::post('/approvals/{approval}/decision', [ApprovalController::class, 'decision']);
            Route::get('/members', [TeamController::class, 'index']);
            Route::patch('/members/{member}', [TeamController::class, 'update']);
            Route::delete('/members/{member}', [TeamController::class, 'destroy']);
            Route::get('/invitations', [InvitationController::class, 'index']);
            Route::post('/invitations', [InvitationController::class, 'store']);
            Route::post('/invitations/{invitation}/resend', [InvitationController::class, 'resend']);
            Route::delete('/invitations/{invitation}', [InvitationController::class, 'destroy']);
            Route::get('/activity', [ActivityController::class, 'index']);
            Route::get('/notifications', [NotificationController::class, 'index']);
            Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
            Route::delete('/notifications/{notification}', [NotificationController::class, 'destroy']);
            Route::post('/notifications/read', [NotificationController::class, 'read']);
        });
    });
});
