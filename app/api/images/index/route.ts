// /app/api/images/index/route.ts
import { NextResponse } from 'next/server';
import { readManifest, syncManifestWithFiles } from '@/lib/manifest';
import { ImageRec } from '@/lib/types';

export async function GET() {
  try {
    // Sync manifest with actual files first
    const syncResult = await syncManifestWithFiles();
    console.log(`Images API: Synced ${syncResult.added} new images, updated ${syncResult.updated}`);
    
    // Read the manifest
    const manifest = await readManifest();
    
    // Return only originals for the gallery
    const originals: ImageRec[] = manifest.originals.map(original => ({
      id: original.id,
      type: original.type,
      path: original.path,
      width: original.width,
      height: original.height,
      mime: original.mime,
      createdAt: original.createdAt,
      tags: original.tags
    }));
    
    console.log(`Images API: Returning ${originals.length} originals`);
    
    return NextResponse.json({ 
      originals,
      sync: syncResult 
    });
    
  } catch (error) {
    console.error('Images API error:', error);
    return NextResponse.json(
      { error: 'Failed to load images' }, 
      { status: 500 }
    );
  }
}