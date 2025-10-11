// /app/api/blends/delete/route.ts
// Delete a blend record and its files

import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { readManifest, deleteBlend } from '@/lib/manifest';

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing blend ID' }, { status: 400 });
    }

    // Read manifest to find blend
    const manifest = await readManifest();
    const blend = manifest.blends?.find(b => b.id === id);

    if (!blend) {
      return NextResponse.json({ error: 'Blend not found' }, { status: 404 });
    }

    // Delete files
    try {
      // Delete main file
      const filePath = path.join(process.cwd(), blend.path.slice(1)); // Remove leading /
      await fs.unlink(filePath).catch(() => {
        // File might not exist, that's okay
      });

      // Delete thumbnail
      const thumbPath = path.join(process.cwd(), blend.thumbPath.slice(1));
      await fs.unlink(thumbPath).catch(() => {
        // Thumbnail might not exist, that's okay
      });

    } catch (fileError) {
      console.warn('Error deleting files for blend', id, ':', fileError);
      // Continue with manifest deletion even if files fail
    }

    // Remove from manifest
    await deleteBlend(id);

    return NextResponse.json({ success: true });

  } catch (error) {
    console.error('Error deleting blend:', error);
    return NextResponse.json(
      { error: 'Failed to delete blend' },
      { status: 500 }
    );
  }
}
