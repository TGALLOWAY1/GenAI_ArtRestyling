// /app/api/variations/clear/route.ts - Clear all variations for a parent image
import { NextRequest, NextResponse } from 'next/server';
import { readManifest, writeManifest } from '@/lib/manifest';
import { deleteTempVariation } from '@/lib/temp-storage';
import fs from 'fs/promises';
import path from 'path';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { parentId, clearSaved = false } = body;

    if (!parentId) {
      return NextResponse.json(
        { error: 'Missing required field: parentId' },
        { status: 400 }
      );
    }

    const manifest = await readManifest();
    const variationsToDelete = manifest.variations.filter(v => 
      v.parentId === parentId && (clearSaved || !v.saved)
    );

    let deletedCount = 0;
    let tempDeletedCount = 0;
    let permanentDeletedCount = 0;

    for (const variation of variationsToDelete) {
      try {
        if (variation.isTemporary && variation.tempPath) {
          // Delete from temp storage
          await deleteTempVariation(variation.tempPath);
          tempDeletedCount++;
          
          // Also delete the corresponding thumbnail
          if (variation.thumb) {
            const thumbPath = variation.thumb.startsWith('/') ? variation.thumb.slice(1) : variation.thumb;
            const fullThumbPath = path.join(process.cwd(), thumbPath);
            try {
              await fs.access(fullThumbPath);
              await fs.unlink(fullThumbPath);
              console.log(`Deleted temp thumbnail: ${thumbPath}`);
            } catch (thumbError) {
              console.warn(`Temp thumbnail does not exist or failed to delete: ${thumbPath}`);
            }
          }
        } else {
          // Delete from permanent storage - only if file exists
          const filePath = variation.path.startsWith('/') ? variation.path.slice(1) : variation.path;
          const fullFilePath = path.join(process.cwd(), filePath);
          
          // Check if file exists before trying to delete
          try {
            await fs.access(fullFilePath);
            await fs.unlink(fullFilePath);
            console.log(`Deleted permanent variation file: ${filePath}`);
          } catch (accessError) {
            console.warn(`Permanent variation file does not exist: ${filePath}`);
          }
          
          // Delete thumbnail if it exists
          if (variation.thumb) {
            const thumbPath = variation.thumb.startsWith('/') ? variation.thumb.slice(1) : variation.thumb;
            const fullThumbPath = path.join(process.cwd(), thumbPath);
            try {
              await fs.access(fullThumbPath);
              await fs.unlink(fullThumbPath);
              console.log(`Deleted thumbnail: ${thumbPath}`);
            } catch (thumbError) {
              console.warn(`Thumbnail does not exist or failed to delete: ${thumbPath}`);
            }
          }
          permanentDeletedCount++;
        }
        deletedCount++;
      } catch (fileError) {
        console.warn(`Failed to delete files for variation ${variation.id}:`, fileError);
        // Continue with deletion even if file operations fail
        deletedCount++;
      }
    }

    // Remove variations from manifest
    manifest.variations = manifest.variations.filter(v => 
      !(v.parentId === parentId && (clearSaved || !v.saved))
    );

    await writeManifest(manifest);

    return NextResponse.json({
      success: true,
      deletedCount,
      tempDeletedCount,
      permanentDeletedCount,
      message: `Cleared ${deletedCount} variations (${tempDeletedCount} temp, ${permanentDeletedCount} permanent)`
    });

  } catch (error) {
    console.error('Error clearing variations:', error);
    return NextResponse.json(
      { error: 'Failed to clear variations' },
      { status: 500 }
    );
  }
}
