<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MemoryContent extends Model
{
    protected $fillable = ['memory_page_id', 'type', 'title', 'content', 'file_path', 'sort_order'];

    public function page()
    {
        return $this->belongsTo(MemoryPage::class, 'memory_page_id');
    }
}
