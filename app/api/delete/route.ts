import { NextRequest, NextResponse } from "next/server";
import { softDelete } from "@/lib/manifest";
import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();

// POST /api/delete - Soft delete images (move to trash, set archived: true)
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
    
    const filesToMove: Array<{ id: string; oldPath: string; newPath: string }> = [];
    
    // Find files to move to trash
    for (const id of ids) {
      const image = allImages.find(img => img.id === id);
      if (image && !image.archived) {
        const oldPath = path.join(ROOT, 'public', image.path);
        const fileName = path.basename(image.path);
        const newPath = path.join(ROOT, 'public', 'trash', `${id}_${fileName}`);
        
        // Check if the file actually exists before trying to move it
        try {
          await fs.access(oldPath);
          filesToMove.push({ id, oldPath, newPath });
        } catch (error) {
          console.warn(`File does not exist, skipping move: ${oldPath}`);
        }
      }
    }
    
    // Ensure trash directory exists
    await fs.mkdir(path.join(ROOT, 'public', 'trash'), { recursive: true });
    
    // Move files to trash
    const movedFiles: string[] = [];
    for (const { id, oldPath, newPath } of filesToMove) {
      try {
        await fs.rename(oldPath, newPath);
        movedFiles.push(id);
      } catch (error) {
        console.warn(`Failed to move file ${oldPath} to trash:`, error);
      }
    }
    
    // Update manifest (set archived: true)
    await softDelete(ids);
    
    return NextResponse.json({ 
      success: true, 
      deleted: ids.length,
      movedToTrash: movedFiles.length,
      errors: ids.length - movedFiles.length
    });
    
  } catch (error) {
    console.error('Failed to delete images:', error);
    return NextResponse.json(
      { error: 'Failed to delete images' },
      { status: 500 }
    );
  }
}
