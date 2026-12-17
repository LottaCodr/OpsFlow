<?php

namespace App\Http\Controllers;

use App\Models\Membership;
use App\Models\Organization;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController
{
    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->load('organizations')]);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        if (! Auth::attempt($data, true)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return $this->me($request);
    }

    public function register(Request $request): JsonResponse
    {
        $data = $request->validate(['name' => 'required|string|max:100', 'email' => 'required|email|max:255|unique:users,email', 'password' => ['required', 'confirmed', Password::min(8)], 'organization' => 'required|string|max:100']);
        $user = DB::transaction(function () use ($data) {
            $user = User::create(['name' => $data['name'], 'email' => $data['email'], 'password' => Hash::make($data['password'])]);
            $organization = Organization::create(['name' => $data['organization'], 'slug' => Str::slug($data['organization']).'-'.Str::lower(Str::random(8))]);
            Membership::create(['organization_id' => $organization->id, 'user_id' => $user->id, 'role' => 'owner']);

            return $user;
        });
        Auth::login($user);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return $this->me($request)->setStatusCode(201);
    }

    public function demo(Request $request): JsonResponse
    {
        abort_unless(config('opsflow.demo'), 404);
        $user = User::where('email', 'alex@opsflow.demo')->firstOrFail();
        Auth::login($user);
        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        return $this->me($request);
    }

    public function token(Request $request): JsonResponse
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string', 'device_name' => 'sometimes|string|max:100']);
        $user = User::where('email', $data['email'])->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages(['email' => 'These credentials do not match our records.']);
        }

        return response()->json(['token' => $user->createToken($data['device_name'] ?? 'API client')->plainTextToken]);
    }

    public function logout(Request $request): JsonResponse
    {
        if ($request->user()->currentAccessToken() && method_exists($request->user()->currentAccessToken(), 'delete')) {
            $request->user()->currentAccessToken()->delete();
        }
        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(['message' => 'Signed out.']);
    }
}
