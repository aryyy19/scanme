<?php

use App\Http\Controllers\Api\ScanMeController;
use Illuminate\Support\Facades\Route;

Route::post('register', [ScanMeController::class, 'register'])->middleware('throttle:10,1');
Route::post('login', [ScanMeController::class, 'login'])->middleware('throttle:10,1');
Route::get('public/{code}', [ScanMeController::class, 'publicPage'])->middleware('throttle:60,1');
Route::get('media/{content}', [ScanMeController::class, 'media']);
Route::get('cover/{page}', [ScanMeController::class, 'cover']);
Route::post('couple/unlock', [ScanMeController::class, 'unlock'])->middleware('throttle:20,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('me', [ScanMeController::class, 'me']);
    Route::post('logout', [ScanMeController::class, 'logout']);
    Route::get('my-codes', [ScanMeController::class, 'myCodes'])->middleware('role:customer');
    Route::post('claim/{code}', [ScanMeController::class, 'claim'])->middleware(['role:customer', 'throttle:20,1']);
    Route::get('my-codes/{code}', [ScanMeController::class, 'myCode'])->middleware('role:customer');
    Route::put('my-codes/{code}/page', [ScanMeController::class, 'savePage'])->middleware('role:customer');
    Route::post('my-codes/{code}/cover', [ScanMeController::class, 'uploadCover'])->middleware('role:customer');
    Route::post('my-codes/{code}/contents', [ScanMeController::class, 'addContent'])->middleware('role:customer');
    Route::delete('my-codes/{code}/contents/{content}', [ScanMeController::class, 'deleteContent'])->middleware('role:customer');
    Route::post('my-codes/{code}/contents/{content}', [ScanMeController::class, 'updateContent'])->middleware('role:customer');
    Route::get('admin/summary', [ScanMeController::class, 'adminSummary'])->middleware('role:admin');
    Route::get('admin/codes', [ScanMeController::class, 'adminCodes'])->middleware('role:admin');
    Route::post('admin/codes', [ScanMeController::class, 'createCode'])->middleware(['role:admin', 'throttle:30,1']);
    Route::patch('admin/codes/{code}', [ScanMeController::class, 'updateCode'])->middleware('role:admin');
    Route::get('admin/codes/{code}', [ScanMeController::class, 'adminCode'])->middleware('role:admin');
    Route::put('admin/codes/{code}/page', [ScanMeController::class, 'savePage'])->middleware('role:admin');
    Route::post('admin/codes/{code}/cover', [ScanMeController::class, 'uploadCover'])->middleware('role:admin');
    Route::post('admin/codes/{code}/contents', [ScanMeController::class, 'addContent'])->middleware('role:admin');
    Route::delete('admin/codes/{code}/contents/{content}', [ScanMeController::class, 'deleteContent'])->middleware('role:admin');
    Route::post('admin/codes/{code}/contents/{content}', [ScanMeController::class, 'updateContent'])->middleware('role:admin');
    Route::get('admin/users', [ScanMeController::class, 'users'])->middleware('role:admin');
    Route::patch('admin/users/{user}', [ScanMeController::class, 'updateUser'])->middleware('role:admin');
});
