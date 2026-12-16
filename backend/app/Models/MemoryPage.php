<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MemoryPage extends Model
{
    protected $fillable = ['qr_code_id', 'title', 'description', 'cover_image', 'is_published'];

    protected function casts(): array
    {
        return ['is_published' => 'boolean'];
    }

    public function qrCode()
    {
        return $this->belongsTo(QrCode::class);
    }

    public function contents()
    {
        return $this->hasMany(MemoryContent::class)->orderBy('sort_order');
    }
}
