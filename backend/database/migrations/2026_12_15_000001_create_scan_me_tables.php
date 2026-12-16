<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->string('role')->default('customer'));
        Schema::create('qr_codes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('created_by')->constrained('users');
            $table->string('code', 64)->unique();
            $table->string('scan_secret', 64)->nullable()->unique();
            $table->string('type', 16);
            $table->boolean('is_active')->default(true);
            $table->boolean('claim_enabled')->default(true);
            $table->timestamp('claimed_at')->nullable();
            $table->timestamps();
        });
        Schema::create('memory_pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('qr_code_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('title')->nullable();
            $table->text('description')->nullable();
            $table->string('cover_image')->nullable();
            $table->boolean('is_published')->default(false);
            $table->timestamps();
        });
        Schema::create('memory_contents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('memory_page_id')->constrained()->cascadeOnDelete();
            $table->string('type', 16);
            $table->string('title')->nullable();
            $table->text('content')->nullable();
            $table->string('file_path')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('memory_contents');
        Schema::dropIfExists('memory_pages');
        Schema::dropIfExists('qr_codes');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('role'));
    }
};
