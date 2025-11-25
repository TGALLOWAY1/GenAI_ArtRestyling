// /app/api/images/route.ts
import { NextResponse } from 'next/server';
import { readManifest } from '@/lib/manifest';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const includeArchived = searchParams.get('archived') === 'true';
  
  const m = await readManifest();
  
  // Filter out archived images unless explicitly requested
  const originals = includeArchived 
    ? m.originals 
    : m.originals.filter(img => !img.archived);
    
  const variations = includeArchived 
    ? m.variations 
    : m.variations.filter(v => !v.archived);
    
  const blends = includeArchived 
    ? (m.blends || []) 
    : (m.blends || []).filter(b => !b.archived);
  
  return NextResponse.json({ 
    originals, 
    variations, 
    blends 
  }, { status: 200 });
}