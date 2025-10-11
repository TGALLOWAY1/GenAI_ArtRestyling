// /app/api/temp-file/route.ts - Serve temporary variation files
import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs/promises';
import path from 'path';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const filePath = searchParams.get('path');
    
    if (!filePath) {
      return new NextResponse('Missing path parameter', { status: 400 });
    }
    
    console.log(`🔍 Temp file request: ${filePath}`);
    
    // Security check - ensure path is within temp directory
    // Handle both full paths (IMAGES/.temp/filename.png) and just filenames
    let fullPath: string;
    if (filePath.startsWith('IMAGES/.temp/')) {
      // Full path provided
      fullPath = path.join(process.cwd(), filePath);
    } else {
      // Just filename provided
      fullPath = path.join(process.cwd(), 'IMAGES', '.temp', filePath);
    }
    
    const tempDir = path.join(process.cwd(), 'IMAGES', '.temp');
    
    // Ensure the resolved path is within the temp directory
    if (!fullPath.startsWith(tempDir)) {
      console.error(`Security check failed: ${fullPath} not within ${tempDir}`);
      return new NextResponse('Invalid path', { status: 403 });
    }
    
    // Check if file exists
    try {
      await fs.access(fullPath);
      console.log(`✅ Temp file found: ${fullPath}`);
    } catch (error) {
      console.error(`❌ Temp file not found: ${fullPath}`, error);
      return new NextResponse('File not found', { status: 404 });
    }
    
    // Read and serve the file
    const fileBuffer = await fs.readFile(fullPath);
    
    return new NextResponse(fileBuffer, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });
  } catch (error) {
    console.error('Error serving temp file:', error);
    return new NextResponse('Internal server error', { status: 500 });
  }
}
