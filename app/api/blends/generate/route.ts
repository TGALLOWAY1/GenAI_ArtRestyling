// /app/api/blends/generate/route.ts
// Generate blend frames from two images

import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';
import path from 'path';
import fs from 'fs/promises';
import { readManifest, appendBlend } from '@/lib/manifest';
import { 
  linspace, 
  blendFilename, 
  resolveImagePath, 
  getAbsolutePath,
  calculateContainDimensions,
  getBlendThumbPath
} from '@/lib/blend-utils';
import type { BlendRec } from '@/lib/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { aId, bId, count = 1, values, t, size } = body;

    console.log('Blend generation request:', { aId, bId, count, values, t, size });

    if (!aId || !bId) {
      return NextResponse.json({ error: 'Missing aId or bId' }, { status: 400 });
    }

    // Read manifest to resolve image paths
    const manifest = await readManifest();
    const pathA = resolveImagePath(aId, manifest);
    const pathB = resolveImagePath(bId, manifest);

    console.log('Resolved paths:', { pathA, pathB });

    if (!pathA || !pathB) {
      return NextResponse.json({ error: 'One or both images not found' }, { status: 404 });
    }

    // Get absolute paths
    const absPathA = getAbsolutePath(pathA);
    const absPathB = getAbsolutePath(pathB);

    console.log('Absolute paths:', { absPathA, absPathB });

    // Load images and get metadata
    const imgA = sharp(absPathA);
    const imgB = sharp(absPathB);
    const metadataA = await imgA.metadata();
    const metadataB = await imgB.metadata();

    console.log('Image metadata:', { metadataA, metadataB });

    if (!metadataA.width || !metadataA.height || !metadataB.width || !metadataB.height) {
      return NextResponse.json({ error: 'Invalid image metadata' }, { status: 400 });
    }

    // Calculate target dimensions
    const dimensions = calculateContainDimensions(
      { width: metadataA.width, height: metadataA.height },
      { width: metadataB.width, height: metadataB.height }
    );

    const targetWidth = size?.w || dimensions.targetWidth;
    const targetHeight = size?.h || dimensions.targetHeight;

    console.log('Target dimensions:', { targetWidth, targetHeight });

    // Resize both images to target size with transparent background
    const resizedA = await imgA
      .resize(targetWidth, targetHeight, { 
        fit: 'contain', 
        background: { r: 0, g: 0, b: 0, alpha: 0 } 
      })
      .png()
      .toBuffer();

    const resizedB = await imgB
      .resize(targetWidth, targetHeight, { 
        fit: 'contain', 
        background: { r: 0, g: 0, b: 0, alpha: 0 } 
      })
      .png()
      .toBuffer();

    // Compute t values
    let tValues: number[];
    if (values && Array.isArray(values)) {
      tValues = values;
    } else if (count === 1) {
      tValues = [t ?? 0.5];
    } else {
      tValues = linspace(0, 1, count);
    }

    console.log('T values:', tValues);

    const timestamp = Date.now();
    const blends: BlendRec[] = [];

    // Ensure temp directory exists
    const tempDir = path.join(process.cwd(), 'IMAGES', '.temp');
    await fs.mkdir(tempDir, { recursive: true });

    // Ensure thumbs directory exists
    const thumbsDir = path.join(process.cwd(), 'IMAGES', '.thumbs');
    await fs.mkdir(thumbsDir, { recursive: true });

    // Generate each blend frame
    for (let i = 0; i < tValues.length; i++) {
      const tValue = tValues[i];
      const filename = blendFilename(timestamp, i, tValue);
      const filePath = path.join(tempDir, filename);
      const thumbPath = getBlendThumbPath(`/IMAGES/.temp/${filename}`);

      console.log(`Generating blend ${i}: t=${tValue}, filename=${filename}`);

      // Create proper crossfade blend using a simpler approach
      let blendBuffer: Buffer;

      if (tValue === 0) {
        // t=0: only image A
        blendBuffer = resizedA;
      } else if (tValue === 1) {
        // t=1: only image B
        blendBuffer = resizedB;
      } else {
        // Crossfade blend: Use Sharp's composite with 'over' blend mode
        // This creates: A * (1-t) + B * t
        blendBuffer = await sharp(resizedA)
          .composite([{
            input: resizedB,
            blend: 'over',
            opacity: tValue
          }])
          .png()
          .toBuffer();
      }

      // Save blend file
      await fs.writeFile(filePath, blendBuffer);

      // Generate thumbnail (512px, flattened to white)
      const thumbBuffer = await sharp(blendBuffer)
        .resize(512, 512, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 1 } })
        .webp()
        .toBuffer();

      const thumbFilePath = path.join(thumbsDir, `${filename.replace('.png', '@512.webp')}`);
      await fs.writeFile(thumbFilePath, thumbBuffer);

      // Create blend record
      const blend: BlendRec = {
        id: `blend_${timestamp}_${i}`,
        type: 'blend',
        saved: false,
        isTemporary: true,
        refs: { a: aId, b: bId },
        t: tValue,
        batch: count > 1 ? { count, spacing: 'linear', values: tValues } : undefined,
        path: `/IMAGES/.temp/${filename}`,
        thumbPath: thumbPath,
        params: {
          size: { w: targetWidth, h: targetHeight, fit: 'contain' }
        },
        createdAt: new Date().toISOString()
      };

      console.log('Created blend record:', blend);

      // Add to manifest
      await appendBlend(blend);
      blends.push(blend);
    }

    console.log('Generated blends:', blends.length);

    return NextResponse.json({ blends });

  } catch (error) {
    console.error('Error generating blends:', error);
    return NextResponse.json(
      { error: 'Failed to generate blends' },
      { status: 500 }
    );
  }
}