import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import { v4 as uuidv4 } from 'uuid';
import { appendVariation } from '@/lib/manifest';
import { findOriginalById } from '@/lib/manifest';
import type { EditParams, VariationRec } from '@/lib/types';
import fs from 'fs/promises';
import path from 'path';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { imageId, bakedEditParams, dataUrl, simpleOps } = body;

    // Validate required fields
    if (!imageId || !bakedEditParams) {
      return NextResponse.json(
        { error: 'Missing required fields: imageId, bakedEditParams' },
        { status: 400 }
      );
    }

    // Find the original image
    const originalImage = await findOriginalById(imageId);
    if (!originalImage) {
      return NextResponse.json(
        { error: 'Original image not found' },
        { status: 404 }
      );
    }

    // Generate new variation ID and path
    const variationId = `var_${uuidv4()}`;
    const variationPath = `/uploads/variations/${variationId}.png`;
    const fullPath = path.join(process.cwd(), 'public', variationPath);

    // Ensure variations directory exists
    const variationsDir = path.dirname(fullPath);
    await fs.mkdir(variationsDir, { recursive: true });

    let finalWidth = originalImage.width;
    let finalHeight = originalImage.height;

    if (dataUrl) {
      // Client-side rendering (skew/perspective used)
      // Validate data URL size
      const base64Data = dataUrl.split(',')[1];
      const sizeInBytes = (base64Data.length * 3) / 4;
      const maxSize = 25 * 1024 * 1024; // 25MB

      if (sizeInBytes > maxSize) {
        return NextResponse.json(
          { error: 'Image too large (max 25MB)' },
          { status: 400 }
        );
      }

      // Decode and save base64 image
      const buffer = Buffer.from(base64Data, 'base64');
      await fs.writeFile(fullPath, buffer);

      // Get dimensions from the saved image
      const metadata = await sharp(buffer).metadata();
      finalWidth = metadata.width || originalImage.width;
      finalHeight = metadata.height || originalImage.height;

    } else if (simpleOps) {
      // Server-side rendering with Sharp (simple operations only)
      const sourcePath = path.join(process.cwd(), 'public', originalImage.path);
      
      let sharpInstance = sharp(sourcePath);

      // Apply rotation (Sharp handles rotation in 90-degree increments)
      if (simpleOps.rotateDeg !== 0) {
        // Convert to nearest 90-degree increment for Sharp
        const rotation = Math.round(simpleOps.rotateDeg / 90) * 90;
        if (rotation !== 0) {
          sharpInstance = sharpInstance.rotate(rotation);
        }
      }

      // Apply flip
      if (simpleOps.flipH) {
        sharpInstance = sharpInstance.flop();
      }
      if (simpleOps.flipV) {
        sharpInstance = sharpInstance.flip();
      }

      // Apply crop
      if (simpleOps.crop && simpleOps.crop.w > 0 && simpleOps.crop.h > 0) {
        const { x, y, w, h } = simpleOps.crop;
        
        // Clamp crop to image bounds
        const clampedX = Math.max(0, Math.min(x, originalImage.width));
        const clampedY = Math.max(0, Math.min(y, originalImage.height));
        const clampedW = Math.max(1, Math.min(w, originalImage.width - clampedX));
        const clampedH = Math.max(1, Math.min(h, originalImage.height - clampedY));
        
        sharpInstance = sharpInstance.extract({
          left: Math.round(clampedX),
          top: Math.round(clampedY),
          width: Math.round(clampedW),
          height: Math.round(clampedH)
        });

        finalWidth = Math.round(clampedW);
        finalHeight = Math.round(clampedH);
      }

      // Save the processed image
      await sharpInstance.png().toFile(fullPath);

    } else {
      return NextResponse.json(
        { error: 'Either dataUrl or simpleOps must be provided' },
        { status: 400 }
      );
    }

    // Create variation record
    const variation: VariationRec = {
      id: variationId,
      type: 'variation',
      parentId: imageId,
      path: variationPath,
      width: finalWidth,
      height: finalHeight,
      mime: 'image/png',
      createdAt: Date.now(),
      saved: true,
      isTemporary: false,
      prompt: 'Transform edit',
      bakedEditParams: bakedEditParams
    };

    // Add to manifest
    await appendVariation(variation);

    return NextResponse.json({
      success: true,
      variation: variation
    });

  } catch (error) {
    console.error('Error saving edit:', error);
    return NextResponse.json(
      { error: 'Failed to save edit' },
      { status: 500 }
    );
  }
}
