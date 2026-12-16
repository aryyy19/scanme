<?php

namespace Tests\Feature;

use App\Models\QrCode;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ScanMeTest extends TestCase
{
    use RefreshDatabase;

    public function test_registration_is_customer_only_and_claim_cannot_be_stolen(): void
    {
        $this->postJson('/api/register', ['name' => 'Satu', 'email' => 'satu@example.com', 'password' => 'password123', 'password_confirmation' => 'password123', 'role' => 'admin'])->assertCreated()->assertJsonPath('user.role', 'customer');
        $admin = User::factory()->create(['role' => 'admin']);
        $customer = User::where('email', 'satu@example.com')->firstOrFail();
        $other = User::factory()->create(['role' => 'customer']);
        Sanctum::actingAs($admin);
        $code = $this->postJson('/api/admin/codes', ['type' => 'regular'])->assertCreated()->json('code');
        Sanctum::actingAs($customer);
        $this->postJson('/api/claim/'.$code)->assertOk();
        Sanctum::actingAs($other);
        $this->postJson('/api/claim/'.$code)->assertStatus(409);
        $this->getJson('/api/my-codes/'.$code)->assertNotFound();
    }

    public function test_couple_page_requires_temporary_access(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        Sanctum::actingAs($admin);
        $created = $this->postJson('/api/admin/codes', ['type' => 'couple'])->assertCreated()->json();
        $code = $created['code'];
        $this->getJson('/api/public/'.$code)->assertForbidden();
        $token = $this->postJson('/api/couple/unlock', ['secret' => $created['scan_secret']])->assertOk()->json('access_token');
        $this->withHeader('X-Couple-Access', $token)->getJson('/api/public/'.$code)->assertOk()->assertJsonPath('status', 'unclaimed');
        $this->postJson('/api/couple/unlock', ['secret' => str_repeat('x', 48)])->assertNotFound();
    }

    public function test_only_owner_or_admin_can_edit_and_private_file_requires_access(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'customer']);
        $stranger = User::factory()->create(['role' => 'customer']);
        $qr = QrCode::create(['code' => str_repeat('a', 32), 'type' => 'couple', 'scan_secret' => str_repeat('b', 48), 'created_by' => $admin->id, 'user_id' => $owner->id]);
        $page = $qr->page()->create(['title' => 'Rahasia', 'is_published' => false]);
        Sanctum::actingAs($stranger);
        $this->putJson('/api/my-codes/'.$qr->code.'/page', ['title' => 'Diubah', 'is_published' => true])->assertNotFound();
        Sanctum::actingAs($owner);
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lZkAAAAASUVORK5CYII=');
        $this->post('/api/my-codes/'.$qr->code.'/cover', ['file' => UploadedFile::fake()->createWithContent('cover.png', $png)])->assertOk();
        $this->withToken($owner->createToken('test')->plainTextToken)->get('/api/cover/'.$page->id)->assertOk();
        Sanctum::actingAs($stranger);
        $this->withToken($stranger->createToken('test')->plainTextToken)->get('/api/cover/'.$page->id)->assertForbidden();
        Sanctum::actingAs($admin);
        $this->putJson('/api/admin/codes/'.$qr->code.'/page', ['title' => 'Dikelola admin', 'is_published' => true])->assertOk()->assertJsonPath('title', 'Dikelola admin');
    }

    public function test_admin_prepared_page_is_visible_and_claim_keeps_its_content(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['role' => 'admin']);
        $customer = User::factory()->create(['role' => 'customer']);
        Sanctum::actingAs($admin);
        $code = $this->postJson('/api/admin/codes', ['type' => 'regular'])->assertCreated()->json('code');
        $this->getJson('/api/public/'.$code)->assertOk()->assertJsonPath('status', 'unclaimed')->assertJsonPath('has_draft', false);

        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lZkAAAAASUVORK5CYII=');
        $this->post('/api/admin/codes/'.$code.'/cover', ['file' => UploadedFile::fake()->createWithContent('cover.png', $png)])->assertSuccessful();
        $this->postJson('/api/admin/codes/'.$code.'/contents', ['type' => 'text', 'title' => 'Pesan', 'content' => 'Halo'])->assertSuccessful();
        $this->getJson('/api/public/'.$code)->assertOk()->assertJsonPath('status', 'unclaimed')->assertJsonPath('has_draft', true);
        $pageId = QrCode::where('code', $code)->firstOrFail()->page->id;
        $this->get('/api/cover/'.$pageId)->assertForbidden();
        $this->putJson('/api/admin/codes/'.$code.'/page', ['title' => 'Kenangan', 'is_published' => true])->assertOk();
        $before = $this->getJson('/api/public/'.$code)->assertOk()->assertJsonPath('status', 'published')->assertJsonPath('unclaimed', true)->json('page');
        $this->get('/api/cover/'.$pageId)->assertOk();

        Sanctum::actingAs($customer);
        $this->postJson('/api/claim/'.$code)->assertOk()->assertJsonPath('page.id', $before['id']);
        $this->assertDatabaseCount('memory_pages', 1);
        $after = $this->getJson('/api/public/'.$code)->assertOk()->assertJsonPath('status', 'published')->assertJsonPath('unclaimed', false)->json('page');
        $this->assertSame($before['cover_image'], $after['cover_image']);
        $this->assertSame($before['contents'][0]['id'], $after['contents'][0]['id']);
    }

    public function test_admin_summary_filters_and_content_update_respect_ownership(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $owner = User::factory()->create(['role' => 'customer']);
        $other = User::factory()->create(['role' => 'customer']);
        $regular = QrCode::create(['code' => str_repeat('r', 32), 'type' => 'regular', 'created_by' => $admin->id, 'user_id' => $owner->id]);
        QrCode::create(['code' => str_repeat('c', 32), 'type' => 'couple', 'scan_secret' => str_repeat('s', 48), 'created_by' => $admin->id]);
        $content = $regular->page()->create()->contents()->create(['type' => 'text', 'title' => 'Awal', 'content' => 'Cerita awal']);

        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/summary')->assertOk()->assertJsonPath('total', 2)->assertJsonPath('regular', 1)->assertJsonPath('couple', 1)->assertJsonPath('claimed', 1)->assertJsonPath('unclaimed', 1)->assertJsonPath('customers', 2);
        $this->getJson('/api/admin/codes?type=couple&ownership=unclaimed')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.type', 'couple');

        Sanctum::actingAs($other);
        $this->postJson('/api/my-codes/'.$regular->code.'/contents/'.$content->id, ['title' => 'Diambil', 'content' => 'Salah'])->assertNotFound();
        Sanctum::actingAs($owner);
        $this->postJson('/api/my-codes/'.$regular->code.'/contents/'.$content->id, ['title' => 'Baru', 'content' => 'Cerita baru'])->assertOk()->assertJsonPath('content', 'Cerita baru');
        $this->assertDatabaseHas('memory_contents', ['id' => $content->id, 'title' => 'Baru']);
    }
}
