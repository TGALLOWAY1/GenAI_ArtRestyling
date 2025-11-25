import { NextRequest, NextResponse } from 'next/server';
import { readManifest } from '@/lib/manifest';
import { mergePalettes, extractPaletteFromFile } from '@/lib/palette';
import path from 'path';
import fs from 'fs/promises';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      seriesId, 
      parentId, 
      topN = 12,
      save = false 
    } = body;

    if (!seriesId && !parentId) {
      return NextResponse.json({ error: 'seriesId or parentId is required' }, { status: 400 });
    }

    const manifest = await readManifest();
    const palettes: any[] = [];

    // Helper function to extract palette for an image if it doesn't exist
    const ensurePaletteExists = async (image: any) => {
      if (image.palette && image.palette.file) {
        try {
          const palettePath = path.join(process.cwd(), 'public', image.palette.file);
          const paletteData = JSON.parse(await fs.readFile(palettePath, 'utf8'));
          return paletteData.colors;
        } catch (error) {
          console.warn('Could not load existing palette, extracting new one:', error);
        }
      }

      // Extract palette if it doesn't exist
      try {
        const imagePath = path.join(process.cwd(), 'public', image.path);
        await fs.access(imagePath);
        
        const paletteResult = await extractPaletteFromFile(imagePath, {
          k: 8,
          algo: "mmcq",
          space: "lab",
          excludeNearWhiteBlack: true
        });

        // Save palette to file
        const paletteFileName = `${image.id}.json`;
        const palettePath = path.join(process.cwd(), 'public', 'uploads', 'palettes', paletteFileName);
        
        await fs.mkdir(path.dirname(palettePath), { recursive: true });
        await fs.writeFile(palettePath, JSON.stringify(paletteResult, null, 2), 'utf8');

        // Update manifest
        const paletteFile = `/uploads/palettes/${paletteFileName}`;
        const imageIndex = manifest.originals.findIndex(img => img.id === image.id);
        if (imageIndex !== -1) {
          manifest.originals[imageIndex].palette = {
            colors: paletteResult.colors,
            meta: paletteResult.meta,
            file: paletteFile
          };
        }

        return paletteResult.colors;
      } catch (error) {
        console.warn('Could not extract palette for image:', image.id, error);
        return null;
      }
    };

    if (parentId) {
      // Get parent image and all its variations
      const parentImage = manifest.originals.find(img => img.id === parentId);
      if (!parentImage) {
        return NextResponse.json({ error: 'Parent image not found' }, { status: 404 });
      }

      // Extract palette for parent image
      const parentPalette = await ensurePaletteExists(parentImage);
      if (parentPalette) {
        palettes.push(parentPalette);
      }

      // Add variation palettes (variations don't have their own palettes, they use parent's)
      const variations = manifest.variations.filter(variation => variation.parentId === parentId);
      // For variations, we use the parent's palette (already added above)
      // We could add a multiplier here if we want variations to have more weight
      for (let i = 0; i < variations.length && parentPalette; i++) {
        palettes.push(parentPalette);
      }
    } else if (seriesId) {
      // Get all images in the series
      const seriesImages = manifest.originals.filter(img => img.series_tags === seriesId);
      const seriesVariations = manifest.variations.filter(variation => variation.series_tags === seriesId);

      // Extract palettes for all original images in the series
      for (const image of seriesImages) {
        const palette = await ensurePaletteExists(image);
        if (palette) {
          palettes.push(palette);
        }
      }

      // For variations, use their parent's palette
      for (const variation of seriesVariations) {
        const parentImage = manifest.originals.find(img => img.id === variation.parentId);
        if (parentImage) {
          const palette = await ensurePaletteExists(parentImage);
          if (palette) {
            palettes.push(palette);
          }
        }
      }
    }

    if (palettes.length === 0) {
      return NextResponse.json({ error: 'No palettes found for the specified series/parent' }, { status: 404 });
    }

    // Merge palettes
    const mergedPalette = mergePalettes(palettes, topN);

    // Update manifest with any new palettes that were extracted
    const { writeManifest } = await import('@/lib/manifest');
    await writeManifest(manifest);

    // Save merged palette if requested
    let savedFile = null;
    if (save) {
      const fileName = seriesId ? `series_${seriesId.replace(/[^a-zA-Z0-9]/g, '_')}.json` : `parent_${parentId}.json`;
      const palettePath = path.join(process.cwd(), 'public', 'uploads', 'palettes', fileName);
      
      await fs.mkdir(path.dirname(palettePath), { recursive: true });
      
      const paletteData = {
        colors: mergedPalette,
        meta: {
          algo: "merged" as const,
          k: mergedPalette.length,
          space: "lab" as const,
          excludeNearWhiteBlack: true,
          createdAt: Date.now(),
          sourceCount: palettes.length
        }
      };
      
      await fs.writeFile(palettePath, JSON.stringify(paletteData, null, 2), 'utf8');
      savedFile = `/uploads/palettes/${fileName}`;
    }

    return NextResponse.json({
      success: true,
      palette: {
        colors: mergedPalette,
        meta: {
          algo: "merged" as const,
          k: mergedPalette.length,
          space: "lab" as const,
          excludeNearWhiteBlack: true,
          createdAt: Date.now(),
          sourceCount: palettes.length
        }
      },
      savedFile,
      sourceCount: palettes.length,
      extractedCount: palettes.length, // All palettes were extracted (either new or cached)
      message: `Successfully created series palette from ${palettes.length} images`
    });

  } catch (error) {
    console.error('Error creating series palette:', error);
    return NextResponse.json(
      { error: 'Failed to create series palette' }, 
      { status: 500 }
    );
  }
}
