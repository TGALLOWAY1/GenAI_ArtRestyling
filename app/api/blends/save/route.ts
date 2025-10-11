// /app/api/blends/save/route.ts
// Save temporary blends to permanent storage

import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { readManifest, toggleBlendSaved } from '@/lib/manifest';
import { getBlendThumbPath } from '@/lib/blend-utils';
import type { BlendRec } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { items, parentId } = body;

    if (!items || !Array.isArray(items) || !parentId) {
      return NextResponse.json({ error: 'Missing items or parentId' }, { status: 400 });
    }

    // Read manifest to find blends
    const manifest = await readManifest();
    const savedBlends: BlendRec[] = [];

    // Ensure permanent blends directory exists
    const permanentDir = path.join(process.cwd(), 'IMAGES', 'variations', parentId, 'blends');
    await fs.mkdir(permanentDir, { recursive: true });

    // Process each blend item
    for (const blendId of items) {
      const blend = manifest.blends?.find(b => b.id === blendId);
      if (!blend || !blend.isTemporary) {
        console.warn(`Blend ${blendId} not found or not temporary`);
        continue;
      }

      // Move file from temp to permanent location
      const tempPath = path.join(process.cwd(), blend.path.slice(1)); // Remove leading /
      const filename = path.basename(blend.path);
      const permanentPath = path.join(permanentDir, filename);
      
      try {
        // Move the file
        await fs.rename(tempPath, permanentPath);
        
        // Update thumb path
        const newThumbPath = getBlendThumbPath(`/IMAGES/variations/${parentId}/blends/${filename}`);
        
        // Move thumbnail if it exists
        const tempThumbPath = path.join(process.cwd(), blend.thumbPath.slice(1));
        const permanentThumbPath = path.join(process.cwd(), newThumbPath.slice(1));
        
        try {
          await fs.rename(tempThumbPath, permanentThumbPath);
        } catch (thumbError) {
          console.warn('Could not move thumbnail:', thumbError);
          // Thumbnail might not exist, that's okay
        }

        // Update manifest entry
        blend.saved = true;
        blend.isTemporary = false;
        blend.path = `/IMAGES/variations/${parentId}/blends/${filename}`;
        blend.thumbPath = newThumbPath;

        // Save to manifest
        await toggleBlendSaved(blendId, true);
        savedBlends.push(blend);

      } catch (fileError) {
        console.error(`Error moving blend ${blendId}:`, fileError);
        // Continue with other blends even if one fails
      }
    }

    return NextResponse.json({ saved: savedBlends });

  } catch (error) {
    console.error('Error saving blends:', error);
    return NextResponse.json(
      { error: 'Failed to save blends' },
      { status: 500 }
    );
  }
}
