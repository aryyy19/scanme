<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\MemoryContent;
use App\Models\MemoryPage;
use App\Models\QrCode;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Laravel\Sanctum\PersonalAccessToken;

class ScanMeController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate(['name' => 'required|string|max:100', 'email' => 'required|email|max:255|unique:users', 'password' => 'required|string|min:8|confirmed']);
        $user = User::create($data + ['role' => 'customer']);

        return response()->json(['user' => $user, 'token' => $user->createToken('scanme')->plainTextToken], 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => 'required|email', 'password' => 'required|string']);
        $user = User::where('email', $data['email'])->first();
        if (! $user || ! Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'Email atau kata sandi salah.'], 422);
        }

        return ['user' => $user, 'token' => $user->createToken('scanme')->plainTextToken];
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return ['message' => 'Berhasil keluar.'];
    }

    public function me(Request $request)
    {
        return $request->user();
    }

    public function myCodes(Request $request)
    {
        return QrCode::with('page')->where('user_id', $request->user()->id)->latest()->get();
    }

    public function myCode(Request $request, string $code)
    {
        return $this->owned($request, $code)->load('page.contents');
    }

    // Lock the QR row so concurrent claims cannot both succeed.
    public function claim(Request $request, string $code)
    {
        return DB::transaction(function () use ($request, $code) {
            $qr = QrCode::where('code', $code)->lockForUpdate()->firstOrFail();
            abort_unless($qr->is_active && $qr->claim_enabled, 403, 'Aktivasi QR dinonaktifkan.');
            abort_if($qr->user_id, 409, 'QR Code sudah dimiliki akun lain.');
            if ($qr->type === 'couple') {
                $this->requireCoupleAccess($request, $qr);
            }
            $qr->update(['user_id' => $request->user()->id, 'claimed_at' => now()]);
            // Admin may have prepared this page before the product is claimed.
            $qr->page()->firstOrCreate([]);

            return $qr->load('page');
        });
    }

    public function adminSummary()
    {
        return [
            'total' => QrCode::count(),
            'regular' => QrCode::where('type', 'regular')->count(),
            'couple' => QrCode::where('type', 'couple')->count(),
            'claimed' => QrCode::whereNotNull('user_id')->count(),
            'unclaimed' => QrCode::whereNull('user_id')->count(),
            'customers' => User::where('role', 'customer')->count(),
        ];
    }

    public function adminCodes(Request $request)
    {
        $filters = $request->validate([
            'search' => 'nullable|string|max:100',
            'type' => ['nullable', Rule::in(['regular', 'couple'])],
            'ownership' => ['nullable', Rule::in(['claimed', 'unclaimed'])],
        ]);

        return QrCode::with(['owner:id,name,email', 'page'])
            ->when($filters['search'] ?? null, function ($query, $search) {
                $query->where(fn ($match) => $match->where('code', 'like', '%'.$search.'%')
                    ->orWhereHas('owner', fn ($owner) => $owner->where('name', 'like', '%'.$search.'%')->orWhere('email', 'like', '%'.$search.'%')));
            })
            ->when($filters['type'] ?? null, fn ($query, $type) => $query->where('type', $type))
            ->when($filters['ownership'] ?? null, fn ($query, $ownership) => $ownership === 'claimed' ? $query->whereNotNull('user_id') : $query->whereNull('user_id'))
            ->latest()->paginate(12)->through(fn ($qr) => $this->adminQr($qr));
    }

    public function createCode(Request $request)
    {
        $data = $request->validate(['type' => ['required', Rule::in(['regular', 'couple'])]]);
        $qr = QrCode::create(['type' => $data['type'], 'code' => Str::random(32), 'scan_secret' => $data['type'] === 'couple' ? Str::random(48) : null, 'created_by' => $request->user()->id]);

        return response()->json($this->adminQr($qr), 201);
    }

    public function adminCode(string $code)
    {
        return QrCode::with('page.contents')->where('code', $code)->firstOrFail();
    }

    public function updateCode(Request $request, string $code)
    {
        $data = $request->validate(['is_active' => 'sometimes|boolean', 'claim_enabled' => 'sometimes|boolean']);
        $qr = QrCode::where('code', $code)->firstOrFail();
        $qr->update($data);

        return $this->adminQr($qr->load('owner', 'page'));
    }

    public function users(Request $request)
    {
        $filters = $request->validate(['search' => 'nullable|string|max:100']);

        return User::where('role', 'customer')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->where(fn ($match) => $match->where('name', 'like', '%'.$search.'%')->orWhere('email', 'like', '%'.$search.'%')))
            ->withCount('qrCodes')->latest()->paginate(12);
    }

    public function updateUser(Request $request, User $user)
    {
        abort_unless($user->role === 'customer', 403);
        $user->update($request->validate(['name' => 'sometimes|required|string|max:100', 'email' => ['sometimes', 'required', 'email', Rule::unique('users')->ignore($user->id)]]));

        return $user;
    }

    public function publicPage(Request $request, string $code)
    {
        $qr = QrCode::with('page.contents')->where('code', $code)->firstOrFail();
        abort_unless($qr->is_active, 404);
        if ($qr->type === 'couple') {
            $this->requireCoupleAccess($request, $qr);
        }
        $page = $qr->page;
        $hasContent = $page && (filled($page->title) || filled($page->description) || filled($page->cover_image) || $page->contents->isNotEmpty());
        if ($hasContent && $page->is_published) {
            return ['status' => 'published', 'type' => $qr->type, 'page' => $page,
                'unclaimed' => ! (bool) $qr->user_id, 'claim_enabled' => $qr->claim_enabled];
        }
        if (! $qr->user_id) {
            return ['status' => 'unclaimed', 'type' => $qr->type,
                'claim_enabled' => $qr->claim_enabled, 'has_draft' => (bool) $hasContent];
        }

        return ['status' => 'unpublished', 'type' => $qr->type];
    }

    public function unlock(Request $request)
    {
        $data = $request->validate(['secret' => 'required|string|size:48']);
        $qr = QrCode::where('scan_secret', $data['secret'])->where('type', 'couple')->where('is_active', true)->firstOrFail();
        $token = Str::random(64);
        Cache::put('couple:'.hash('sha256', $token), $qr->id, now()->addMinutes(20));

        return ['code' => $qr->code, 'access_token' => $token, 'expires_in' => 1200];
    }

    public function savePage(Request $request, string $code)
    {
        $qr = $this->owned($request, $code);
        $data = $request->validate(['title' => 'nullable|string|max:150', 'description' => 'nullable|string|max:3000', 'is_published' => 'required|boolean']);
        $page = $qr->page ?? $qr->page()->create();
        $page->update($data);

        return $page->load('contents');
    }

    public function uploadCover(Request $request, string $code)
    {
        $qr = $this->owned($request, $code);
        $file = $request->validate(['file' => 'required|file|mimes:jpg,jpeg,png,webp|max:'.config('scanme.max_file_kb')])['file'];
        $this->checkQuota($qr, $file->getSize());
        $page = $qr->page ?? $qr->page()->create();
        if ($page->cover_image) {
            Storage::disk('local')->delete($page->cover_image);
        }
        $page->update(['cover_image' => $file->store('memories/'.$qr->id, 'local')]);

        return $page;
    }

    public function addContent(Request $request, string $code)
    {
        $qr = $this->owned($request, $code);
        $data = $request->validate([
            'type' => ['required', Rule::in(['image', 'video', 'document', 'link', 'text'])],
            'title' => 'nullable|string|max:150', 'content' => 'nullable|string|max:5000',
            'file' => 'nullable|file|max:'.config('scanme.max_file_kb'),
        ]);
        $fileType = in_array($data['type'], ['image', 'video', 'document']);
        if ($fileType) {
            $request->validate(['file' => ['required', 'file', 'mimes:'.match ($data['type']) {
                'image' => 'jpg,jpeg,png,webp', 'video' => 'mp4,webm', 'document' => 'pdf'
            }]]);
            $this->checkQuota($qr, $request->file('file')->getSize());
        } else {
            if ($data['type'] === 'link') {
                $request->validate(['content' => 'required|url:http,https|max:2000']);
            }
            if ($data['type'] === 'text') {
                $request->validate(['content' => 'required|string|max:5000']);
            }
        }
        $page = $qr->page ?? $qr->page()->create();

        return $page->contents()->create(['type' => $data['type'], 'title' => $data['title'] ?? null, 'content' => $data['content'] ?? null, 'file_path' => $fileType ? $request->file('file')->store('memories/'.$qr->id, 'local') : null, 'sort_order' => ($page->contents()->max('sort_order') ?? -1) + 1]);
    }

    public function deleteContent(Request $request, string $code, MemoryContent $content)
    {
        $qr = $this->owned($request, $code);
        abort_unless($content->memory_page_id === $qr->page?->id, 404);
        if ($content->file_path) {
            Storage::disk('local')->delete($content->file_path);
        }
        $content->delete();

        return response()->noContent();
    }

    public function updateContent(Request $request, string $code, MemoryContent $content)
    {
        $qr = $this->owned($request, $code);
        abort_unless($content->memory_page_id === $qr->page?->id, 404);
        $data = $request->validate([
            'title' => 'nullable|string|max:150',
            'content' => 'nullable|string|max:5000',
            'file' => 'nullable|file|max:'.config('scanme.max_file_kb'),
        ]);
        if (in_array($content->type, ['link', 'text'])) {
            $request->validate(['content' => $content->type === 'link' ? 'required|url:http,https|max:2000' : 'required|string|max:5000']);
            abort_if($request->hasFile('file'), 422, 'Jenis konten ini tidak menerima file.');
        } elseif ($request->hasFile('file')) {
            $request->validate(['file' => ['file', 'mimes:'.match ($content->type) {
                'image' => 'jpg,jpeg,png,webp', 'video' => 'mp4,webm', 'document' => 'pdf'
            }]]);
            $this->checkQuota($qr, $request->file('file')->getSize(), $content->file_path);
            $newPath = $request->file('file')->store('memories/'.$qr->id, 'local');
            if ($content->file_path) {
                Storage::disk('local')->delete($content->file_path);
            }
            $data['file_path'] = $newPath;
        }
        unset($data['file']);
        $content->update($data);

        return $content;
    }

    public function media(Request $request, MemoryContent $content)
    {
        $qr = $content->page->qrCode;
        $this->authorizeFile($request, $qr);
        abort_unless($content->file_path && Storage::disk('local')->exists($content->file_path), 404);

        return Storage::disk('local')->response($content->file_path);
    }

    public function cover(Request $request, MemoryPage $page)
    {
        $this->authorizeFile($request, $page->qrCode);
        abort_unless($page->cover_image && Storage::disk('local')->exists($page->cover_image), 404);

        return Storage::disk('local')->response($page->cover_image);
    }

    private function owned(Request $request, string $code): QrCode
    {
        if ($request->user()->role === 'admin') {
            return QrCode::where('code', $code)->firstOrFail();
        }

        return QrCode::where('code', $code)->where('user_id', $request->user()->id)->firstOrFail();
    }

    private function requireCoupleAccess(Request $request, QrCode $qr): void
    {
        $token = $request->header('X-Couple-Access');
        abort_unless($token && Cache::get('couple:'.hash('sha256', $token)) === $qr->id, 403, 'Pindai kedua potongan QR terlebih dahulu.');
    }

    private function authorizeFile(Request $request, QrCode $qr): void
    {
        if ($request->bearerToken()) {
            $user = PersonalAccessToken::findToken($request->bearerToken())?->tokenable;
            if ($user && ($user->id === $qr->user_id || $user->role === 'admin')) {
                return;
            }
        }
        abort_unless($qr->is_active && $qr->page?->is_published, 403);
        if ($qr->type === 'couple') {
            $this->requireCoupleAccess($request, $qr);
        }
    }

    private function checkQuota(QrCode $qr, int $incoming, ?string $replacingPath = null): void
    {
        $used = 0;
        foreach ($qr->page?->contents ?? [] as $content) {
            if ($content->file_path) {
                $used += Storage::disk('local')->size($content->file_path);
            }
        }
        if ($qr->page?->cover_image) {
            $used += Storage::disk('local')->size($qr->page->cover_image);
        }
        if ($replacingPath && Storage::disk('local')->exists($replacingPath)) {
            $used -= Storage::disk('local')->size($replacingPath);
        }
        abort_if($used + $incoming > config('scanme.max_total_kb') * 1024, 422, 'Batas penyimpanan halaman terlampaui.');
    }

    private function adminQr(QrCode $qr): array
    {
        $url = rtrim(config('scanme.public_url'), '/').($qr->type === 'couple' ? '/s/'.$qr->scan_secret : '/m/'.$qr->code);

        return $qr->toArray() + ['print_url' => $url];
    }
}
