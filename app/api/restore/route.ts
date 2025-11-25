import { NextRequest, NextResponse } from "next/server";
import { restore } from "@/lib/manifest";
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();

// POST /api/restore - Restore images from trash (move back, clear archived: true)
export async function POST(req: NextRequest) {
  try {
    const { ids } = await req.json();
    
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: 'ids must be a non-empty array' },
        { status: 400 }
      );
    }
    
    // Read manifest to get file paths
    const { readManifest } = await import("@/lib/manifest");
    const manifest = await readManifest();
    
    const allImages = [
      ...manifest.originals,
      ...manifest.variations,
      ...manifest.blends || []
    ];
    
    const filesToRestore: Array<{ id: string; trashPath: string; restorePath: string }> = [];
    
    // Find files to restore from trash
    for (const id of ids) {
      const image = allImages.find(img => img.id === id);
      if (image && image.archived) {
        const fileName = path.basename(image.path);
        const trashPath = path.join(ROOT, 'public', 'trash', `${id}_${fileName}`);
        const restorePath = path.join(ROOT, 'public', image.path);
        
        filesToRestore.push({ id, trashPath, restorePath });
      }
    }
    
    // Restore files from trash
    const restoredFiles: string[] = [];
    for (const { id, trashPath, restorePath } of filesToRestore) {
      try {
        // Ensure target directory exists
        await fs.mkdir(path.dirname(restorePath), { recursive: true });
        
        await fs.rename(trashPath, restorePath);
        restoredFiles.push(id);
      } catch (error) {
        console.warn(`Failed to restore file ${trashPath}:`, error);
      }
    }
    
    // Update manifest (clear archived: true)
    await restore(ids);
    
    return NextResponse.json({ 
      success: true, 
      restored: ids.length,
      filesRestored: restoredFiles.length,
      errors: ids.length - restoredFiles.length
    });
    
  } catch (error) {
    console.error('Failed to restore images:', error);
    return NextResponse.json(
      { error: 'Failed to restore images' },
      { status: 500 }
    );
  }
}
