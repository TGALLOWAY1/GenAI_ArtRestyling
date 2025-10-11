import { NextRequest, NextResponse } from 'next/server';
import { readManifest, writeManifest } from '@/lib/manifest';
import fs from 'fs';
import path from 'path';

export async function DELETE(request: NextRequest) {
  try {
    const { id } = await request.json();
    
    if (!id) {
      return NextResponse.json({ error: 'Image ID is required' }, { status: 400 });
    }

    // Read current manifest
    const manifest = await readManifest();
    const imageIndex = manifest.images.findIndex(img => img.id === id);
    
    if (imageIndex === -1) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    const image = manifest.images[imageIndex];
    
    // Delete the physical file
    const filePath = path.join(process.cwd(), 'public', image.path);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Remove from manifest
    manifest.images.splice(imageIndex, 1);
    
    // Write updated manifest
    await writeManifest(manifest);

    return NextResponse.json({ success: true, message: 'Image deleted successfully' });
  } catch (error) {
    console.error('Delete image error:', error);
    return NextResponse.json(
      { error: 'Failed to delete image' }, 
      { status: 500 }
    );
  }
}
