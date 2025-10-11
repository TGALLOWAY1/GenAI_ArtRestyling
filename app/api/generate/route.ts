import { NextResponse } from "next/server";
import { findImage, appendImage } from "@/lib/store";
import { generateStream } from "@/lib/comfy";
import { slugifyFilename } from "@/lib/paths";
import { saveVariation, clearVariationsFolder } from "@/lib/variations";
import { copyFile, mkdir } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { randomUUID } from "crypto";

// Simple single-flight mutex in memory
let generating = false;

function clamp(n: number, lo: number, hi: number): number { 
  return Math.max(lo, Math.min(hi, n)); 
}

async function cleanImageForComfyUI(sourcePath: string, targetPath: string, targetDimensions?: {width?: number, height?: number}): Promise<void> {
  console.log(`🔄 Starting image preprocessing for: ${sourcePath}`);
  
  try {
    // First, probe the image to get its current dimensions
    const imageInfo = await sharp(sourcePath).metadata();
    console.log(`📏 Original image dimensions: ${imageInfo.width}x${imageInfo.height}`);
    
    // Determine target dimensions with memory safety limits
    const targetWidth = targetDimensions?.width || 512;
    const targetHeight = targetDimensions?.height || 512;
    
    // Memory safety: Never exceed 512px on any dimension for ComfyUI (very conservative)
    const maxDimension = Math.min(targetWidth, targetHeight, 512);
    const safetyWidth = Math.min(targetWidth, maxDimension);
    const safetyHeight = Math.min(targetHeight, maxDimension);
    
    console.log(`🎯 Target image dimensions: ${safetyWidth}x${safetyHeight}`);
    
    // Check if image is already small enough
    if ((imageInfo.width || 0) <= 512 && (imageInfo.height || 0) <= 512) {
      console.log(`✅ Image already small enough, copying as-is`);
      await copyFile(sourcePath, targetPath);
      return;
    }
    
    console.log(`🔧 Resizing image from ${imageInfo.width}x${imageInfo.height} to ${safetyWidth}x${safetyHeight}`);
    
    // Use sharp to resize to safe dimensions and convert to PNG
    await sharp(sourcePath)
      .resize(safetyWidth, safetyHeight, { 
        fit: 'cover', // Use 'cover' to ensure exact dimensions
        position: 'center',
        kernel: sharp.kernel.lanczos3,
        fastShrinkOnLoad: false
      })
      .png({ 
        quality: 95, 
        compressionLevel: 9,
        progressive: false
      })
      .toFile(targetPath);
    
    console.log(`✅ Successfully resized image: ${targetPath}`);
    
    // Verify the processed image dimensions
    const processedImageInfo = await sharp(targetPath).metadata();
    console.log(`🔍 Verified processed image: ${processedImageInfo.width}x${processedImageInfo.height}`);
    
    if ((processedImageInfo.width || 0) > 512 || (processedImageInfo.height || 0) > 512) {
      throw new Error(`Processed image still too large: ${processedImageInfo.width}x${processedImageInfo.height}`);
    }
    
    console.log(`🎉 Image preprocessing completed successfully`);
    
  } catch (error) {
    console.error('❌ Image preprocessing failed:', error);
    console.error('Sharp error details:', error);
    
    // For debugging, let's try a simpler approach
    console.log('🔄 Attempting fallback: simple resize without advanced options');
    try {
      await sharp(sourcePath)
        .resize(512, 512)
        .png()
        .toFile(targetPath);
      
      const fallbackInfo = await sharp(targetPath).metadata();
      console.log(`✅ Fallback resize successful: ${fallbackInfo.width}x${fallbackInfo.height}`);
      
      if ((fallbackInfo.width || 0) > 512 || (fallbackInfo.height || 0) > 512) {
        throw new Error(`Fallback resize still too large: ${fallbackInfo.width}x${fallbackInfo.height}`);
      }
      
    } catch (fallbackError) {
      console.error('❌ Fallback resize also failed:', fallbackError);
      
      // Last resort: copy the original and let ComfyUI handle it with tiled operations
      console.log('🚨 Last resort: copying original image (will rely on tiled VAE operations)');
      await copyFile(sourcePath, targetPath);
      
      // But warn about potential memory issues
      console.warn('⚠️ WARNING: Using original large image - this may cause memory issues if tiled VAE operations fail');
    }
  }
}

// Track generation state for cancellation support
let currentGenerationId: string | null = null;
let currentGenerationSignal: AbortSignal | null = null;

export async function POST(req: Request) {
  // Check for cancellation early
  const cancelledGenerations = (global as any).cancelledGenerations || new Set();
  
  // Single-flight protection with better cancellation support
  if (generating && !req.signal?.aborted) {
    return NextResponse.json({ error: "busy" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const src = await findImage(body.sourceId);
    if (!src || src.type !== "hero") return NextResponse.json({ error: "hero not found" }, { status: 400 });
    
    // Generate a simple operation ID for tracking
    const operationId = `gen_${Date.now()}`;
    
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
    
    // Memory-safe dimension clamping first (before image processing)
    const raw = body ?? {};
    const width  = clamp(Number(raw?.params?.width  ?? 512), 256, 512);   // Maximum 512px to prevent VAE memory explosion
    const height = clamp(Number(raw?.params?.height ?? 512), 256, 512);  // Maximum 512px to prevent VAE memory explosion  
    const batch  = clamp(Number(raw?.batch ?? body?.params?.batch_size ?? 1), 1, 1); // Only 1 at a time for memory safety
    
    console.log(`🛡️ Memory-safe dimensions: ${width}x${height}, batch: ${batch}`);
    console.log(`📊 Estimated VAE memory per image: ~${Math.round((width * height / 64) * 2 / 1024)}KB`);

    // Clean and copy image to ComfyUI input directory with target dimensions
    try {
      await cleanImageForComfyUI(absPath, comfyImagePath, { width, height });
      
      // Verify the processed image dimensions
      const processedImageInfo = await sharp(comfyImagePath).metadata();
      console.log(`✅ Processed image: ${processedImageInfo.width}x${processedImageInfo.height} (requested: ${width}x${height})`);
      
      // Assert dimensions are within safety bounds
      if ((processedImageInfo.width || 0) > 512 || (processedImageInfo.height || 0) > 512) {
        throw new Error(`Processed image too large: ${processedImageInfo.width}x${processedImageInfo.height}. Maximum allowed: 512x512`);
      }
      
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require('fs');
      if (fs.existsSync(comfyImagePath)) {
        console.log('✅ Image file indexed in ComfyUI input directory');
      } else {
        console.error('❌ Image file not found in ComfyUI input directory after copy');
        throw new Error('Image processing failed');
      }
    } catch (error) {
      console.error('Failed to clean/copy image to ComfyUI input:', error);
      throw new Error(`Failed to process image for ComfyUI: ${error}`);
    }

    const params = {
      ...raw.params,
      source_image: comfyImagePath,
      prompt: raw.params?.prompt || raw.prompt || "same art style, different composition, varied proportions",
      negative_prompt: raw.params?.negative_prompt || "text, watermark, signature, photoreal, realistic, identical pose",
      width,
      height,
      steps: clamp(Number(raw?.params?.steps ?? 28), 8, 50),
      guidance_scale: clamp(Number(raw?.params?.guidance_scale ?? 5.5), 1, 12),
      denoise_strength: Math.max(0.05, Math.min(0.95, Number(raw?.params?.denoise_strength ?? 0.7))),
      batch_size: batch,
      ip_weight: clamp(Number(raw?.params?.ip_weight ?? 0.8), 0.4, 1.0),
      ip_adapter_style_weight: clamp(Number(raw?.params?.ip_adapter_style_weight ?? raw?.params?.ip_weight ?? 0.8), 0.4, 1.0),
      ip_adapter_color_weight: clamp(Number(raw?.params?.ip_adapter_color_weight ?? raw?.params?.ip_weight ?? 0.8), 0.4, 1.0),
      controlnet_weight: clamp(Number(raw?.params?.controlnet_weight ?? 0.0), 0.0, 1.0),
      seeds: raw.params?.seeds || undefined,
      // Memory safety flags:
      __force_fp16: true,
      __tile_vae_decode: true,
      __no_intermediate_saves: true
    };

    // Emit job summary to server log
    console.info("[GENERATE] job", {
      sourceId: raw.sourceId,
      width, height, batch,
      steps: params.steps,
      cfg: params.guidance_scale,
      denoise: params.denoise_strength,
      fp16: params.__force_fp16,
      tileVAE: params.__tile_vae_decode,
      noSaves: params.__no_intermediate_saves
    });

    // Set up request signal tracking
    currentGenerationId = operationId;
    currentGenerationSignal = req.signal;
    
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (obj: any) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
        
        // Check for cancellation before starting
        if (cancelledGenerations.has(operationId) || req.signal?.aborted) {
          send({ type: "error", message: "Generation cancelled before starting" });
          controller.close();
          return;
        }
        
        generating = true;
        try {
          send({ type: "start", total: batch });
          
          const streamArgs = {
            sourceId: raw.sourceId,
            prompt: params.prompt,
            negative_prompt: params.negative_prompt,
            params,
            batch
          };
          
          let i = 0;
          for await (const v of generateStream(streamArgs, req.signal)) {
            // Check for cancellation during stream processing
            if (cancelledGenerations.has(operationId) || req.signal?.aborted) {
              send({ type: "error", message: "Generation cancelled during processing" });
              break;
            }
            
            send({ type: "progress", index: i, total: batch });
            send({ type: "variation", data: v });
            i++;
          }
          
          // Only send done if not cancelled
          if (!cancelledGenerations.has(operationId) && !req.signal?.aborted) {
            send({ type: "done", total: batch });
          }
        } catch (e: any) {
          console.error("[GENERATE] error", e?.message);
          
          // Handle cancellation errors specifically
          if (e?.message?.includes('aborted') || e?.message?.includes('cancelled')) {
            send({ type: "error", message: "Generation cancelled by user" });
          } else {
            send({ type: "error", message: e?.message ?? "generation_failed" });
          }
        } finally {
          generating = false;
          currentGenerationId = null;
          currentGenerationSignal = null;
          controller.close();
        }
      }
    });
    
    return new NextResponse(stream, { 
      headers: { 
        "Content-Type": "application/x-ndjson", 
        "Cache-Control": "no-store" 
      }
    });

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