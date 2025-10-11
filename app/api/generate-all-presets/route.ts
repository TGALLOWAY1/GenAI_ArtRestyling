import { NextResponse } from "next/server";
import { findImage } from "@/lib/store";
import { generateStream } from "@/lib/comfy";
import { slugifyFilename } from "@/lib/paths";
import { copyFile, mkdir } from "fs/promises";
import path from "path";
import sharp from "sharp";
import { getPresets } from "@/lib/presets";

// Simple single-flight mutex in memory
let generatingAllPresets = false;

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

export async function POST(req: Request) {
  // Single-flight protection
  if (generatingAllPresets) {
    return NextResponse.json({ error: "bulk generation already in progress" }, { status: 429 });
  }

  try {
    const body = await req.json();
    const src = await findImage(body.sourceId);
    if (!src || src.type !== "hero") return NextResponse.json({ error: "hero not found" }, { status: 400 });
    
    // Get all presets
    const presets = await getPresets();
    const presetKeys = Object.keys(presets).filter(key => key !== '__default__');
    
    if (presetKeys.length === 0) {
      return NextResponse.json({ error: "no presets found" }, { status: 400 });
    }
    
    const absPath = path.join(process.cwd(), "public", src.path);
    
    // Copy image to ComfyUI input directory
    const comfyPath = process.env.COMFY_PATH || './ComfyUI';
    const comfyInputDir = path.join(comfyPath, 'input');
    const original = path.basename(absPath);
    const safeName = slugifyFilename(original).replace(/\.(jpg|jpeg)$/i, '.png');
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
    
    // Memory-safe dimension clamping
    const raw = body ?? {};
    const width  = clamp(Number(raw?.params?.width  ?? 512), 256, 512);
    const height = clamp(Number(raw?.params?.height ?? 512), 256, 512);
    const batch  = clamp(Number(raw?.batch ?? body?.params?.batch_size ?? 1), 1, 1);
    
    console.log(`🛡️ Memory-safe dimensions: ${width}x${height}, batch: ${batch}`);
    console.log(`📊 Estimated VAE memory per image: ~${Math.round((width * height / 64) * 2 / 1024)}KB`);

    // Clean and copy image to ComfyUI input directory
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

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (obj: any) => controller.enqueue(encoder.encode(JSON.stringify(obj) + "\n"));
        
        generatingAllPresets = true;
        try {
          send({ type: "start", total: presetKeys.length });
          
          let completedPresets = 0;
          
          for (const presetKey of presetKeys) {
            const preset = presets[presetKey];
            if (!preset) continue;
            
            send({ type: "preset_start", presetKey, presetName: preset.name });
            
            try {
              const params = {
                source_image: comfyImagePath,
                prompt: preset.prompt,
                negative_prompt: preset.negative_prompt,
                width,
                height,
                steps: clamp(Number(preset.steps ?? 28), 8, 50),
                guidance_scale: clamp(Number(preset.guidance_scale ?? 5.5), 1, 12),
                denoise_strength: Math.max(0.05, Math.min(0.95, Number(preset.denoise_strength ?? 0.7))),
                batch_size: batch,
                ip_weight: clamp(Number(preset.ip_weight ?? 0.8), 0.4, 1.0),
                ip_adapter_style_weight: clamp(Number(preset.ip_adapter_style_weight ?? preset.ip_weight ?? 0.8), 0.4, 1.0),
                ip_adapter_color_weight: clamp(Number(preset.ip_adapter_color_weight ?? preset.ip_weight ?? 0.8), 0.4, 1.0),
                controlnet_weight: clamp(Number(preset.controlnet.weight ?? 0.0), 0.0, 1.0),
                use_controlnet: preset.controlnet.enabled,
                controlnet_type: preset.controlnet.type,
                // Memory safety flags:
                __force_fp16: true,
                __tile_vae_decode: true,
                __no_intermediate_saves: true
              };

              const streamArgs = {
                sourceId: raw.sourceId,
                prompt: preset.prompt,
                negative_prompt: preset.negative_prompt,
                params,
                batch
              };
              
              let variationCount = 0;
              for await (const v of generateStream(streamArgs, req.signal)) {
                send({ 
                  type: "variation", 
                  presetKey, 
                  presetName: preset.name,
                  data: v,
                  variationIndex: variationCount 
                });
                variationCount++;
              }
              
              send({ type: "preset_complete", presetKey, presetName: preset.name, variationCount });
              completedPresets++;
              
            } catch (presetError: any) {
              console.error(`[GENERATE-ALL-PRESETS] error for preset ${presetKey}:`, presetError?.message);
              send({ 
                type: "preset_error", 
                presetKey, 
                presetName: preset.name,
                error: presetError?.message ?? "preset_generation_failed" 
              });
            }
          }
          
          send({ type: "done", total: presetKeys.length, completed: completedPresets });
          
        } catch (e: any) {
          console.error("[GENERATE-ALL-PRESETS] error", e?.message);
          send({ type: "error", message: e?.message ?? "bulk_generation_failed" });
        } finally {
          generatingAllPresets = false;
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
    console.error('Bulk generation error:', error);
    
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    
    // Provide helpful error messages for common issues
    let userMessage = 'Bulk generation failed';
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
