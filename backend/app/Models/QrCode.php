<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class QrCode extends Model
{
    protected $fillable = ['user_id', 'created_by', 'code', 'scan_secret', 'type', 'is_active', 'claim_enabled', 'claimed_at'];

    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'claim_enabled' => 'boolean', 'claimed_at' => 'datetime'];
    }

    public function owner()
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    public function page()
    {
        return $this->hasOne(MemoryPage::class);
    }
}
