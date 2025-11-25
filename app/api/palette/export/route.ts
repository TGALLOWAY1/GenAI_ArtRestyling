import { NextRequest, NextResponse } from 'next/server';
import { paletteToCSSVars } from '@/lib/palette';
import path from 'path';
import fs from 'fs/promises';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { 
      palette, 
      format = "json", 
      filename,
      prefix = "--pv" 
    } = body;

    if (!palette || !palette.colors) {
      return NextResponse.json({ error: 'Palette data is required' }, { status: 400 });
    }

    let content: string;
    let contentType: string;
    let fileExtension: string;

    switch (format) {
      case "css":
        content = paletteToCSSVars(palette.colors, prefix);
        contentType = "text/css";
        fileExtension = "css";
        break;
      case "json":
      default:
        content = JSON.stringify(palette, null, 2);
        contentType = "application/json";
        fileExtension = "json";
        break;
    }

    // Generate filename if not provided
    const finalFilename = filename || `palette_${Date.now()}.${fileExtension}`;

    // Save to palettes directory
    const filePath = path.join(process.cwd(), 'public', 'uploads', 'palettes', finalFilename);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, content, 'utf8');

    return NextResponse.json({
      success: true,
      filename: finalFilename,
      downloadUrl: `/uploads/palettes/${finalFilename}`,
      contentType,
      size: content.length
    });

  } catch (error) {
    console.error('Error exporting palette:', error);
    return NextResponse.json(
      { error: 'Failed to export palette' }, 
      { status: 500 }
    );
  }
}
