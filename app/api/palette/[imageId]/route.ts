import { NextRequest, NextResponse } from 'next/server';
import { findOriginalById, findVariationById, readManifest } from '@/lib/manifest';
import path from 'path';
import fs from 'fs/promises';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ imageId: string }> }
) {
  try {
    const { imageId } = await params;

    if (!imageId) {
      return NextResponse.json({ error: 'imageId is required' }, { status: 400 });
    }

    // Find the image in manifest
    const manifest = await readManifest();
    let image = manifest.originals.find(img => img.id === imageId);
    let isVariation = false;
    
    if (!image) {
      const variation = manifest.variations.find(variation => variation.id === imageId);
      if (variation) {
        image = manifest.originals.find(img => img.id === variation.parentId);
        isVariation = true;
      }
    }

    if (!image) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    // Check if palette exists
    if (!image.palette || !image.palette.file) {
      return NextResponse.json({ error: 'No palette found for this image' }, { status: 404 });
    }

    // Load palette from file
    try {
      const palettePath = path.join(process.cwd(), 'public', image.palette.file);
      const paletteData = JSON.parse(await fs.readFile(palettePath, 'utf8'));
      
      return NextResponse.json({
        success: true,
        palette: paletteData,
        imageId,
        isVariation
      });
    } catch (error) {
      console.error('Error loading palette file:', error);
      return NextResponse.json({ error: 'Palette file not found' }, { status: 404 });
    }

  } catch (error) {
    console.error('Error getting palette:', error);
    return NextResponse.json(
      { error: 'Failed to get palette' }, 
      { status: 500 }
    );
  }
}
