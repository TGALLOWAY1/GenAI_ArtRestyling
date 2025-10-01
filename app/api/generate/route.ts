import { NextResponse } from "next/server";
import { findImage, appendImage } from "@/lib/store";
import { runComfy } from "@/lib/comfy";
import { slugifyFilename } from "@/lib/paths";
import { writeFile, copyFile, mkdir } from "fs/promises";
import { randomUUID } from "crypto";
import path from "path";
import sharp from "sharp";

async function cleanImageForComfyUI(sourcePath: string, targetPath: string): Promise<void> {
  try {
    // Use sharp to strip EXIF data, resize to reasonable dimensions, and convert to PNG for better compatibility
    await sharp(sourcePath)
      .resize(1024, 1024, { 
        fit: 'inside', 
        withoutEnlargement: true,
        fastShrinkOnLoad: false 
      })
      .png({ quality: 95 }) // Convert to PNG for better ComfyUI compatibility
      .toFile(targetPath);
    
    console.log(`Successfully cleaned and resized image: ${targetPath}`);
  } catch (error) {
    console.error('Failed to clean image with sharp, falling back to copy:', error);
    // Fallback to regular copy if sharp fails
    await copyFile(sourcePath, targetPath);
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const src = await findImage(body.sourceId);
    if (!src || src.type !== "hero") return NextResponse.json({ error: "hero not found" }, { status: 400 });
    
    const absPath = path.join(process.cwd(), "public", src.path);
    
    // Copy image to ComfyUI input directory
    const comfyPath = process.env.COMFY_PATH || './ComfyUI';
    const comfyInputDir = path.join(comfyPath, 'input');
    const original = path.basename(absPath); // e.g., "burnt 1.jpg"
    const safeName = slugifyFilename(original).replace(/\.(jpg|jpeg)$/i, '.png'); // "burnt-1.png"
    const comfyImagePath = path.join(comfyInputDir, safeName);
    
    console.log('ComfyUI path:', comfyPath);
    console.log('ComfyUI input directory:', comfyInputDir);
    console.log('Source image path:', absPath);
    console.log('Original filename:', original);
    console.log('Sanitized filename:', safeName);
    console.log('Target image path:', comfyImagePath);
    
    // Ensure ComfyUI input directory exists
    try {
      await mkdir(comfyInputDir, { recursive: true });
      console.log('ComfyUI input directory created/verified');
    } catch (error) {
      console.log('ComfyUI input directory already exists or creation failed:', error);
    }
    
    // Clean and copy image to ComfyUI input directory
    try {
      await cleanImageForComfyUI(absPath, comfyImagePath);
      console.log(`Successfully cleaned and copied image to ComfyUI input: ${comfyImagePath}`);
      
      // Verify the file was copied
      const fs = require('fs');
      if (fs.existsSync(comfyImagePath)) {
        console.log('Image file verified in ComfyUI input directory');
      } else {
        console.error('Image file not found in ComfyUI input directory after copy');
      }
    } catch (error) {
      console.error('Failed to clean/copy image to ComfyUI input:', error);
      throw new Error(`Failed to process image for ComfyUI: ${error}`);
    }
    
    const images = await runComfy({ ...body.params, source_image: comfyImagePath });
    const generated: Array<{ id: string; data: string }> = [];
    
    for (const img of images) {
      const id = `var_${Date.now()}_${randomUUID().slice(0, 6)}`;
      // Convert buffer to base64 for preview
      const base64Data = Buffer.from(img).toString('base64');
      generated.push({ id, data: base64Data });
    }
    
    return NextResponse.json({ images: generated });
  } catch (error) {
    console.error('Generation error:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    // Provide helpful error messages for common issues
    let userMessage = 'Generation failed';
    let statusCode = 500;
    
    if (errorMessage.includes('No model checkpoints found')) {
      userMessage = 'No AI models installed';
      statusCode = 503;
    } else if (errorMessage.includes('Cannot reach ComfyUI')) {
      userMessage = 'ComfyUI is not running';
      statusCode = 503;
    } else if (errorMessage.includes('Image file not found')) {
      userMessage = 'Source image not found';
      statusCode = 404;
    }
    
    return NextResponse.json({ 
      error: userMessage,
      details: errorMessage,
      troubleshooting: errorMessage.includes('No model checkpoints found') ? {
        title: 'Install AI Models',
        steps: [
          'Run: node scripts/download-model.js sdxl-base',
          'Wait for download to complete (6.6GB)',
          'Restart ComfyUI if running',
          'Try generating again'
        ]
      } : undefined
    }, { status: statusCode });
  }
}