// /app/api/cleanup-orphans/route.ts - Clean up orphaned thumbnails
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { readManifest } from '@/lib/manifest';

export async function POST(request: NextRequest) {
  try {
    const THUMBS_DIR = path.join(process.cwd(), 'IMAGES', '.thumbs');
    const TEMP_DIR = path.join(process.cwd(), 'IMAGES', '.temp');
    
    // Read manifest to get current variations
    const manifest = await readManifest();
    const currentVariations = manifest.variations || [];
    
    // Get all thumbnail files
    let thumbFiles: string[] = [];
    try {
      thumbFiles = await fs.readdir(THUMBS_DIR);
    } catch (error) {
      console.log('Thumbs directory does not exist or is empty');
      return NextResponse.json({
        success: true,
        deletedCount: 0,
        message: 'No thumbs directory found'
      });
    }
    
    // Filter for temp thumbnails (pattern: .temp_temp_*.webp)
    const tempThumbFiles = thumbFiles.filter(file => 
      file.startsWith('.temp_temp_') && file.endsWith('.webp')
    );
    
    console.log(`Found ${tempThumbFiles.length} temp thumbnail files`);
    
    let deletedCount = 0;
    const deletedFiles: string[] = [];
    
    for (const thumbFile of tempThumbFiles) {
      try {
        // Extract temp filename from thumbnail name
        // Pattern: .temp_temp_1759527549712_551604_8b2ee5@512.webp
        // Extract: temp_1759527549712_551604_8b2ee5.png
        const baseName = thumbFile.replace('.temp_temp_', 'temp_').replace('@512.webp', '.png');
        const tempFilePath = path.join(TEMP_DIR, baseName);
        
        // Check if corresponding temp file exists
        let tempFileExists = false;
        try {
          await fs.access(tempFilePath);
          tempFileExists = true;
        } catch {
          tempFileExists = false;
        }
        
        // Check if variation exists in manifest
        const variationExists = currentVariations.some(v => 
          v.tempPath && v.tempPath.includes(baseName)
        );
        
        // Delete thumbnail if no corresponding temp file or manifest entry
        if (!tempFileExists && !variationExists) {
          const thumbPath = path.join(THUMBS_DIR, thumbFile);
          await fs.unlink(thumbPath);
          deletedCount++;
          deletedFiles.push(thumbFile);
          console.log(`Deleted orphaned thumbnail: ${thumbFile}`);
        }
      } catch (error) {
        console.warn(`Failed to process thumbnail ${thumbFile}:`, error);
      }
    }
    
    return NextResponse.json({
      success: true,
      deletedCount,
      deletedFiles,
      message: `Cleaned up ${deletedCount} orphaned thumbnails`
    });
    
  } catch (error) {
    console.error('Error cleaning up orphaned thumbnails:', error);
    return NextResponse.json(
      { error: 'Failed to cleanup orphaned thumbnails' },
      { status: 500 }
    );
  }
}
