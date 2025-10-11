import { NextResponse } from 'next/server';
import { syncManifestWithFiles } from '@/lib/manifest';

export async function POST() {
  try {
    console.log('API: Syncing manifest with IMAGES folder...');
    
    const { added, updated } = await syncManifestWithFiles();
    
    return NextResponse.json({
      success: true,
      message: `Synced files: ${added} added, ${updated} updated`,
      added,
      updated
    });
    
  } catch (error) {
    console.error('Failed to sync images:', error);
    return NextResponse.json(
      { error: 'Failed to sync images from IMAGES folder' },
      { status: 500 }
    );
  }
}
