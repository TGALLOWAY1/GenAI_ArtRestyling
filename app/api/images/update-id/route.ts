import { NextRequest, NextResponse } from "next/server";
import { readManifest, writeManifest } from "@/lib/manifest";

// POST /api/images/update-id - Update an image's ID and cascade changes
export async function POST(req: NextRequest) {
  try {
    const { oldId, newId } = await req.json();
    
    if (!oldId || !newId || typeof oldId !== 'string' || typeof newId !== 'string') {
      return NextResponse.json(
        { error: 'oldId and newId must be non-empty strings' },
        { status: 400 }
      );
    }

    if (oldId === newId) {
      return NextResponse.json(
        { error: 'oldId and newId must be different' },
        { status: 400 }
      );
    }

    // Validate new ID format (alphanumeric, hyphens, underscores only)
    if (!/^[a-zA-Z0-9_-]+$/.test(newId)) {
      return NextResponse.json(
        { error: 'newId must contain only alphanumeric characters, hyphens, and underscores' },
        { status: 400 }
      );
    }

    const manifest = await readManifest();
    
    // Check if new ID already exists
    const existingWithNewId = manifest.originals.find(img => img.id === newId) ||
                             manifest.variations.find(variation => variation.id === newId);
    
    if (existingWithNewId) {
      return NextResponse.json(
        { error: 'An image with this ID already exists' },
        { status: 409 }
      );
    }

    // Find the image to update
    let imageToUpdate = manifest.originals.find(img => img.id === oldId);
    let isOriginal = true;
    
    if (!imageToUpdate) {
      imageToUpdate = manifest.variations.find(variation => variation.id === oldId);
      isOriginal = false;
    }

    if (!imageToUpdate) {
      return NextResponse.json(
        { error: 'Image not found' },
        { status: 404 }
      );
    }

    // Update the image ID
    imageToUpdate.id = newId;

    // Update parentId references in variations if this is an original
    if (isOriginal) {
      manifest.variations.forEach(variation => {
        if (variation.parentId === oldId) {
          variation.parentId = newId;
        }
      });
    }

    // Write the updated manifest
    await writeManifest(manifest);

    return NextResponse.json({ 
      success: true, 
      oldId,
      newId,
      updated: true
    });
    
  } catch (error) {
    console.error('Failed to update image ID:', error);
    return NextResponse.json(
      { error: 'Failed to update image ID' },
      { status: 500 }
    );
  }
}
