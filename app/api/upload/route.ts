import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import sharp from "sharp";
import { appendOriginal, generateSeriesName } from "@/lib/manifest";
import { generateThumbs } from "@/lib/thumbs";
import type { ImageRec } from "@/lib/types";

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const seriesValue = (formData.get('series_tags') as string | null) || null;
    const autoNumber = formData.get('auto_number') === 'true';
    
    let series_tags: string | undefined;
    
    if (seriesValue && seriesValue.trim().length > 0) {
      const baseName = seriesValue.trim();
      if (autoNumber) {
        // Generate automatic series name with numbering
        series_tags = await generateSeriesName(baseName);
      } else {
        // Use the series name as-is
        series_tags = baseName;
      }
    }
    
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    // Validate file type
    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/heic', 'image/heif'];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ 
        error: `Invalid file type. Allowed: ${allowedTypes.join(', ')}` 
      }, { status: 400 });
    }

    // Validate file size (40MB max per spec)
    const maxSize = 40 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json({ 
        error: "File too large. Maximum size is 40MB" 
      }, { status: 413 });
    }

    // Generate unique filename and destination structure
    const id = `orig_${randomUUID()}`;
    const uploadRoot = path.join(process.cwd(), "public", "uploads", "sources");
    
    // Ensure directory exists
    fs.mkdirSync(uploadRoot, { recursive: true });

    // Read file buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    
    // Process with Sharp: auto-rotate (EXIF), convert HEIC/HEIF→PNG by default
    const base = sharp(buffer, { failOn: 'none' }).rotate();
    const meta = await base.metadata();
    const maxDim = 2048;
    const resized = base.resize(maxDim, maxDim, { fit: 'inside', withoutEnlargement: true });

    const needsPng = file.type === 'image/heic' || file.type === 'image/heif';
    const outExt = needsPng ? 'png' : (file.type === 'image/jpeg' || file.type === 'image/jpg' ? 'jpg' : file.type === 'image/webp' ? 'webp' : 'png');
    const filename = `${id}.${outExt}`;
    const filePath = path.join(uploadRoot, filename);

    let processedBuffer: Buffer;
    if (outExt === 'png') {
      processedBuffer = await resized.png({ compressionLevel: 9 }).toBuffer();
    } else if (outExt === 'jpg') {
      processedBuffer = await resized.jpeg({ quality: 92 }).toBuffer();
    } else {
      processedBuffer = await resized.toBuffer();
    }

    await fsp.writeFile(filePath, processedBuffer);

    // Get final dimensions/mime from processed image
    const finalMeta = await sharp(processedBuffer).metadata();
    const width = finalMeta.width || meta.width || 0;
    const height = finalMeta.height || meta.height || 0;
    const finalMime = outExt === 'jpg' ? 'image/jpeg' : `image/${outExt}`;

    // Generate thumbnails (256/512)
    const thumbs = await generateThumbs(filePath, id);

    // Create image record
    const imageRec: ImageRec = {
      id,
      type: "original",
      path: `/uploads/sources/${filename}`,
      width,
      height,
      mime: finalMime,
      createdAt: Date.now(),
      archived: false,
      series_tags
    } as ImageRec;

    // Append to manifest atomically
    await appendOriginal(imageRec);

    return NextResponse.json({ 
      ok: true,
      record: imageRec,
      thumbs: { '256': thumbs.sm, '512': thumbs.md }
    });

  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ 
      ok: false,
      error: error instanceof Error ? error.message : 'Upload failed' 
    }, { status: (error as any)?.status || 500 });
  }
}
