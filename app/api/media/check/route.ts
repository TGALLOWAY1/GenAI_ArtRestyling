import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { isPathAllowed, getMimeByExt } from '@/lib/media-client';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filePath = searchParams.get('path');
    
    if (!filePath) {
      return NextResponse.json({ error: 'Path parameter required' }, { status: 400 });
    }
    
    // Security check - ensure path is within IMAGES directory
    if (!isPathAllowed(filePath)) {
      console.warn(`Media check: Unsafe path rejected: ${filePath}`);
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    
    // Construct absolute path
    const imagesDir = path.join(process.cwd(), 'IMAGES');
    const absolutePath = path.join(imagesDir, filePath);
    
    // Check if file exists
    try {
      await fs.access(absolutePath);
    } catch {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    
    // Get file stats
    const stats = await fs.stat(absolutePath);
    const mime = getMimeByExt(filePath);
    
    // Analyze image with Sharp
    try {
      const buffer = await fs.readFile(absolutePath);
      const metadata = await sharp(buffer).metadata();
      
      // Get luminance stats for black detection
      let imageStats;
      let meanLuma = 0;
      let hasAlpha = false;
      
      try {
        imageStats = await sharp(buffer).stats();
        const firstChannel = imageStats.channels?.[0];
        meanLuma = firstChannel?.mean ?? 0;
        hasAlpha = Boolean(metadata.hasAlpha);
      } catch (statsError) {
        console.warn(`Failed to get stats for ${filePath}:`, statsError);
      }
      
      const result = {
        path: filePath,
        bytes: stats.size,
        mime,
        width: metadata.width || 0,
        height: metadata.height || 0,
        format: metadata.format || 'unknown',
        hasAlpha,
        meanLuma,
        density: metadata.density || null,
        channels: metadata.channels || null,
        space: metadata.space || null,
        // Indicate likely black image issue
        isLikelyBlack: meanLuma < 1.0 && (metadata.width ?? 0) * (metadata.height ?? 0) > 0,
        // Provide debug info
        debug: {
          statsRetrieved: Boolean(imageStats),
          metadataComplete: Boolean(metadata.width && metadata.height),
          sizeBytes: stats.size,
          modifiedTime: stats.mtime.toISOString()
        }
      };
      
      console.log(`Media.check: Analyzed ${filePath}:`, {
        size: `${result.width}x${result.height}`,
        format: result.format,
        bytes: result.bytes,
        meanLuma: result.meanLuma.toFixed(2),
        isLikelyBlack: result.isLikelyBlack
      });
      
      return NextResponse.json(result);
      
    } catch (sharpError) {
      console.error(`Failed to analyze ${filePath}:`, sharpError);
      return NextResponse.json({
        path: filePath,
        bytes: stats.size,
        mime,
        error: 'Failed to analyze image',
        debug: {
          modifiedTime: stats.mtime.toISOString(),
          readable: stats.size > 0
        }
      }, { status: 200 }); // Return what we can
    }
    
  } catch (error) {
    console.error('Media check error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

