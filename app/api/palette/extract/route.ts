import { NextRequest, NextResponse } from 'next/server';
import { findOriginalById, findVariationById, readManifest, writeManifest } from '@/lib/manifest';
import { extractPaletteFromFile, savePaletteJSON } from '@/lib/palette';
import path from 'path';
import fs from 'fs/promises';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      imageId, 
      k = 8, 
      algo = "mmcq", 
      space = "lab", 
      excludeNearWhiteBlack = true,
      force = false 
    } = body;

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

    // Check if palette already exists and force is not set
    if (!force && image.palette && image.palette.file) {
      try {
        const palettePath = path.join(process.cwd(), 'public', image.palette.file);
        await fs.access(palettePath);
        
        // Return existing palette
        const paletteData = JSON.parse(await fs.readFile(palettePath, 'utf8'));
        return NextResponse.json({
          success: true,
          palette: paletteData,
          cached: true
        });
      } catch {
        // File doesn't exist, continue with extraction
      }
    }

    // Get absolute path to image
    const imagePath = path.join(process.cwd(), 'public', image.path);
    
    try {
      await fs.access(imagePath);
    } catch {
      return NextResponse.json({ error: 'Image file not found' }, { status: 404 });
    }

    // Extract palette
    const paletteResult = await extractPaletteFromFile(imagePath, {
      k,
      algo,
      space,
      excludeNearWhiteBlack
    });

    // Save palette to file
    const paletteFileName = `${imageId}.json`;
    const palettePath = path.join(process.cwd(), 'public', 'uploads', 'palettes', paletteFileName);
    
    // Ensure palettes directory exists
    await fs.mkdir(path.dirname(palettePath), { recursive: true });
    
    await savePaletteJSON(palettePath, paletteResult);

    // Update manifest
    const paletteFile = `/uploads/palettes/${paletteFileName}`;
    
    // Update the image record in manifest
    const imageIndex = manifest.originals.findIndex(img => img.id === imageId);
    if (imageIndex !== -1) {
      manifest.originals[imageIndex].palette = {
        colors: paletteResult.colors,
        meta: paletteResult.meta,
        file: paletteFile
      };
    }

    await writeManifest(manifest);

    return NextResponse.json({
      success: true,
      palette: paletteResult,
      cached: false
    });

  } catch (error) {
    console.error('Error extracting palette:', error);
    return NextResponse.json(
      { error: 'Failed to extract palette' }, 
      { status: 500 }
    );
  }
}
