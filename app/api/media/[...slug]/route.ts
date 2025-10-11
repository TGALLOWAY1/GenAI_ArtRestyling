import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';
import { getMimeType } from '@/lib/media';

// GET /api/media/[...slug] - Stream files with correct headers
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string[] }> }
) {
  try {
    // Reconstruct the file path from slug parameters
    const resolvedParams = await params;
    const filePath = decodeURIComponent(resolvedParams.slug.join('/'));
    
    // Security: prevent directory traversal
    if (filePath.includes('..') || filePath.includes('~')) {
      return NextResponse.json(
        { error: 'Invalid file path' },
        { status: 400 }
      );
    }

    // Determine if this is a request for a thumbnail or full image
    const isThumbnail = path.dirname(filePath).includes('.thumbs');
    
    // Handle IMAGES folder - serve from root level, not public folder
    let publicPath: string;
    if (filePath.startsWith('IMAGES/')) {
      publicPath = path.join(process.cwd(), filePath);
    } else {
      publicPath = isThumbnail 
        ? path.join('public', filePath)
        : path.join('public', filePath);
    }

    try {
      // Check if file exists
      const fileStats = await fs.stat(publicPath);
      
      // Get MIME type
      const mimeType = getMimeType(filePath);
      
      // Generate ETag for caching
      const etag = `"${fileStats.mtime.getTime()}-${fileStats.size}"`;
      
      // Check if client has cached version
      const ifNoneMatch = request.headers.get('if-none-match');
      if (ifNoneMatch === etag) {
        return new NextResponse(null, { status: 304 });
      }

      // Read file
      const fileBuffer = await fs.readFile(publicPath);
      
      // Set appropriate headers
      return new NextResponse(fileBuffer, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': fileStats.size.toString(),
          'Cache-Control': 'public, max-age=31536000, immutable', // 1 year cache
          'ETag': etag,
          'Last-Modified': fileStats.mtime.toUTCString(),
        },
      });
    } catch (fileError) {
      // If file doesn't exist, try to serve placeholder
      try {
        const placeholderPath = path.join('public', 'placeholder.svg');
        const placeholderBuffer = await fs.readFile(placeholderPath);
        
        return new NextResponse(placeholderBuffer, {
          status: 200,
          headers: {
            'Content-Type': 'image/svg+xml',
            'Cache-Control': 'public, max-age=3600', // 1 hour cache for placeholder
          },
        });
      } catch (placeholderError) {
        console.error(`File not found: ${publicPath}`);
        return NextResponse.json(
          { error: 'File not found' },
          { status: 404 }
        );
      }
    }
  } catch (error) {
    console.error('Error serving media file:', error);
    return NextResponse.json(
      { error: 'Failed to serve media file' },
      { status: 500 }
    );
  }
}