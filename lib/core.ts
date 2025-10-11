// /lib/core.ts - Core service layer for the simplified GenAI Artwork Web App
// === CURSOR: PURPOSE === Main service layer for image management and generation
// Consolidates all core functionality into a single file for easy maintenance

import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import { ensureThumbnailSimple } from './media-server';
import { saveVariationToTemp, getTempFileUrl, isTempPath, moveVariationToPermanent, deleteTempVariation } from './temp-storage';
import type { Params, ImageRec, VariationRec, Manifest } from './types';

export type { Params, ImageRec, VariationRec, Manifest };
// === END SAFE EDIT ZONE ===

const MANIFEST_PATH = 'manifest.json';
const IMAGES_PATH = 'IMAGES';
const THUMBS_PATH = path.join(IMAGES_PATH, '.thumbs');

// Ensure directories exist
async function ensureDirectories() {
  await fs.mkdir(IMAGES_PATH, { recursive: true });
  await fs.mkdir(THUMBS_PATH, { recursive: true });
}

// Initialize empty manifest if not exists
async function ensureManifest() {
  try {
    await fs.access(MANIFEST_PATH);
  } catch {
    await fs.writeFile(MANIFEST_PATH, JSON.stringify({ originals: [], variations: [] }, null, 2));
  }
}

// Get directory contents safely
async function readDirSafe(dirPath: string): Promise<string[]> {
  try {
    return await fs.readdir(dirPath);
  } catch {
    return [];
  }
}

// Probe image dimensions and metadata
async function probeImage(imagePath: string): Promise<{ width: number; height: number; mime: string }> {
  try {
    const metadata = await sharp(path.join('public', imagePath)).metadata();
    return {
      width: metadata.width || 512,
      height: metadata.height || 512,
      mime: `image/${metadata.format || 'unknown'}`
    };
  } catch (error) {
    console.error(`Failed to probe image ${imagePath}:`, error);
    return { width: 512, height: 512, mime: 'image/unknown' };
  }
}

// Core API functions
export async function listImages(): Promise<Manifest> {
  await ensureDirectories();
  await ensureManifest();
  
  // Read current manifest
  let manifest: Manifest;
  try {
    const manifestData = await fs.readFile(MANIFEST_PATH, 'utf-8');
    manifest = JSON.parse(manifestData);
  } catch {
    manifest = { originals: [], variations: [] };
  }

  // Scan IMAGES directory for originals not in manifest
  const imagesDir = await readDirSafe(IMAGES_PATH);
  const imageFiles = imagesDir.filter(file => 
    /\.(jpg|jpeg|png|webp)$/i.test(file) && !file.startsWith('.')
  );

  let manifestUpdated = false;
  
  for (const file of imageFiles) {
    const existingImage = manifest.originals.find(img => img.path === `/IMAGES/${file}`);
    if (!existingImage) {
      const fullPath = `/IMAGES/${file}`;
      const probe = await probeImage(fullPath);
      const thumbPath = await ensureThumbnailSimple(fullPath);
      
      const newImage: ImageRec = {
        id: `img_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        path: fullPath,
        width: probe.width,
        height: probe.height,
        mime: probe.mime,
        createdAt: Date.now()
      };
      
      manifest.originals.push(newImage);
      manifestUpdated = true;
    }
  }

  if (manifestUpdated) {
    await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  }

  return manifest;
}

// Generate variations using ComfyUI
export async function createVariations(input: {
  sourceId: string;
  prompt: string;
  negative_prompt?: string;
  params: Params;
  batch: number;
}, abortSignal?: AbortSignal): Promise<VariationRec[]> {
  const manifest = await listImages();
  const sourceImage = manifest.originals.find(img => img.id === input.sourceId);
  
  if (!sourceImage) {
    throw new Error(`Source image ${input.sourceId} not found`);
  }

  // Call ComfyUI (placeholder implementation)
  // Handle IMAGES folder - use root level, not public folder
  const sourceImagePath = sourceImage.path.startsWith('/IMAGES/') 
    ? path.join(process.cwd(), sourceImage.path.slice(1)) // Remove leading slash and join with cwd
    : path.join('public', sourceImage.path);
    
  const comfyResults = await callComfyUI({
    source_image: sourceImagePath,
    prompt: input.prompt,
    negative_prompt: input.negative_prompt || '',
    ...input.params,
    batch_size: input.batch
  }, abortSignal);

  const variations: VariationRec[] = [];
  const timestamp = Date.now();

  for (let i = 0; i < comfyResults.length; i++) {
    const result = comfyResults[i];
    const variationId = `var_${timestamp}_${i}_${Math.random().toString(36).substr(2, 6)}`;
    
    // Save to temporary storage instead of permanent storage
    const tempResult = await saveVariationToTemp(
      result.buffer,
      input.params.seed || Math.floor(Math.random() * 1000000),
      sourceImage.id
    );
    
    const variation: VariationRec = {
      id: variationId,
      path: getTempFileUrl(tempResult.tempPath), // Use temp URL for serving
      tempPath: tempResult.tempPath, // Store actual temp path
      width: tempResult.metadata.width,
      height: tempResult.metadata.height,
      mime: tempResult.metadata.mime,
      createdAt: timestamp,
      type: "variation",
      parentId: sourceImage.id,
      thumb: tempResult.thumbPath,
      saved: false,
      isTemporary: true, // Mark as temporary
      prompt: input.prompt,
      negative_prompt: input.negative_prompt,
      params: input.params
    };
    
    variations.push(variation);
  }

  // Update manifest using centralized writer
  const { writeManifest } = await import('./manifest');
  const updatedManifest = await listImages();
  updatedManifest.variations.push(...variations);
  await writeManifest(updatedManifest);

  return variations;
}

// Toggle save status for a variation
export async function toggleSave(id: string, saved: boolean): Promise<void> {
  const manifest = await listImages();
  const variation = manifest.variations.find(v => v.id === id);
  
  if (!variation) {
    throw new Error(`Variation ${id} not found`);
  }
  
  if (saved && variation.isTemporary && variation.tempPath) {
    // Moving from temp to permanent storage
    try {
      const permanentResult = await moveVariationToPermanent(
        variation.tempPath,
        variation.id,
        variation.parentId
      );
      
      // Update variation record
      variation.path = permanentResult.permanentPath;
      variation.tempPath = undefined;
      variation.isTemporary = false;
      variation.saved = true;
      if (permanentResult.thumbPath) {
        variation.thumb = permanentResult.thumbPath;
      }
      
      console.log(`Moved variation ${id} from temp to permanent storage`);
    } catch (error) {
      console.error(`Failed to move variation ${id} to permanent storage:`, error);
      throw new Error(`Failed to move variation to permanent storage: ${error}`);
    }
  } else if (!saved && !variation.isTemporary) {
    // Moving from permanent to temp storage (unsave)
    // For now, we'll just mark as unsaved but keep the file
    // In a more advanced implementation, we could move it back to temp
    variation.saved = false;
  } else {
    // Just update the saved status
    variation.saved = saved;
  }
  
  // Update manifest
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
}

// Delete a variation
export async function deleteVariation(id: string): Promise<void> {
  const manifest = await listImages();
  const variationIndex = manifest.variations.findIndex(v => v.id === id);
  
  if (variationIndex >= 0) {
    const variation = manifest.variations[variationIndex];
    
    // Delete the files based on storage type
    try {
      if (variation.isTemporary && variation.tempPath) {
        // Delete from temp storage
        await deleteTempVariation(variation.tempPath);
      } else {
        // Delete from permanent storage - only if file exists
        const filePath = variation.path.startsWith('/') ? variation.path.slice(1) : variation.path;
        const fullFilePath = path.join(process.cwd(), filePath);
        
        // Check if file exists before trying to delete
        try {
          await fs.access(fullFilePath);
          await fs.unlink(fullFilePath);
          console.log(`Deleted permanent variation file: ${filePath}`);
        } catch (accessError) {
          console.warn(`Permanent variation file does not exist: ${filePath}`);
        }
        
        // Delete thumbnail if it exists
        if (variation.thumb) {
          const thumbPath = variation.thumb.startsWith('/') ? variation.thumb.slice(1) : variation.thumb;
          const fullThumbPath = path.join(process.cwd(), thumbPath);
          try {
            await fs.access(fullThumbPath);
            await fs.unlink(fullThumbPath);
            console.log(`Deleted thumbnail: ${thumbPath}`);
          } catch (thumbError) {
            console.warn(`Thumbnail does not exist or failed to delete: ${thumbPath}`);
          }
        }
      }
    } catch (fileError) {
      console.warn(`Failed to delete files for variation ${id}:`, fileError);
    }
    
    // Remove from manifest
    manifest.variations.splice(variationIndex, 1);
    await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  }
}

// Copy and preprocess image to ComfyUI input directory
async function copyImageToComfyUI(sourceImagePath: string): Promise<string> {
  const comfyInputDir = path.join('ComfyUI', 'input');
  
  try {
    // Ensure ComfyUI input directory exists
    await fs.mkdir(comfyInputDir, { recursive: true });
    
    // Generate a unique filename for the image (always use PNG for processed images)
    const timestamp = Date.now();
    const filename = `input_${timestamp}.png`;
    const destPath = path.join(comfyInputDir, filename);
    
    console.log(`🔄 Starting image preprocessing for ComfyUI: ${sourceImagePath}`);
    
    // First, probe the image to get its current dimensions
    const imageInfo = await sharp(sourceImagePath).metadata();
    console.log(`📏 Original image dimensions: ${imageInfo.width}x${imageInfo.height}`);
    
    // Memory safety: Never exceed 512px on any dimension for ComfyUI (very conservative)
    const maxDimension = 512;
    const safetyWidth = Math.min(imageInfo.width || 512, maxDimension);
    const safetyHeight = Math.min(imageInfo.height || 512, maxDimension);
    
    console.log(`🎯 Target image dimensions: ${safetyWidth}x${safetyHeight}`);
    
    // Check if image is already small enough
    if ((imageInfo.width || 0) <= 512 && (imageInfo.height || 0) <= 512) {
      console.log(`✅ Image already small enough, copying as-is`);
      await fs.copyFile(sourceImagePath, destPath);
      return destPath;
    }
    
    console.log(`🔧 Resizing image from ${imageInfo.width}x${imageInfo.height} to ${safetyWidth}x${safetyHeight}`);
    
    // Use sharp to resize to safe dimensions and convert to PNG
    await sharp(sourceImagePath)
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
      .toFile(destPath);
    
    console.log(`✅ Successfully resized image: ${destPath}`);
    
    // Verify the processed image dimensions
    const processedImageInfo = await sharp(destPath).metadata();
    console.log(`🔍 Verified processed image: ${processedImageInfo.width}x${processedImageInfo.height}`);
    
    if ((processedImageInfo.width || 0) > 512 || (processedImageInfo.height || 0) > 512) {
      throw new Error(`Processed image still too large: ${processedImageInfo.width}x${processedImageInfo.height}`);
    }
    
    console.log(`🎉 Image preprocessing completed successfully`);
    return destPath;
    
  } catch (error) {
    console.error('❌ Image preprocessing failed:', error);
    console.error('Sharp error details:', error);
    
    // For debugging, let's try a simpler approach
    console.log('🔄 Attempting fallback: simple resize without advanced options');
    try {
      const timestamp = Date.now();
      const filename = `input_${timestamp}.png`;
      const destPath = path.join(comfyInputDir, filename);
      
      await sharp(sourceImagePath)
        .resize(512, 512)
        .png()
        .toFile(destPath);
      
      const fallbackInfo = await sharp(destPath).metadata();
      console.log(`✅ Fallback resize successful: ${fallbackInfo.width}x${fallbackInfo.height}`);
      
      if ((fallbackInfo.width || 0) > 512 || (fallbackInfo.height || 0) > 512) {
        throw new Error(`Fallback resize still too large: ${fallbackInfo.width}x${fallbackInfo.height}`);
      }
      
      return destPath;
      
    } catch (fallbackError) {
      console.error('❌ Fallback resize also failed:', fallbackError);
      
      // Last resort: copy the original and let ComfyUI handle it with tiled operations
      console.log('🚨 Last resort: copying original image (will rely on tiled VAE operations)');
      const timestamp = Date.now();
      const ext = path.extname(sourceImagePath);
      const filename = `input_${timestamp}${ext}`;
      const destPath = path.join(comfyInputDir, filename);
      
      await fs.copyFile(sourceImagePath, destPath);
      
      // But warn about potential memory issues
      console.warn('⚠️ WARNING: Using original large image - this may cause memory issues if tiled VAE operations fail');
      return destPath;
    }
  }
}

// ComfyUI integration (placeholder - implement based on your ComfyUI setup)
async function callComfyUI(args: any, abortSignal?: AbortSignal): Promise<Array<{ buffer: Buffer }>> {
  // Import the actual ComfyUI integration
  const { runComfy } = await import('./comfy');
  
  console.log('Calling ComfyUI with args:', args);
  
  try {
    // Copy the source image to ComfyUI input directory
    const sourceImagePath = path.resolve(args.source_image);
    const comfyImagePath = await copyImageToComfyUI(sourceImagePath);
    
    // Determine batch size and generate multiple seeds
    const batchSize = args.batch_size || 4;
    const seeds: number[] = [];
    
    for (let i = 0; i < batchSize; i++) {
      if (args.seed) {
        seeds.push(args.seed + i); // Use sequential seeds starting from provided seed
      } else {
        seeds.push(Math.floor(Math.random() * 1000000)); // Use random seeds
      }
    }
    
    // Map the arguments to the format expected by comfy.ts
    const comfyArgs = {
      // File paths - use the path in ComfyUI input directory
      source_image: comfyImagePath,
      
      // Text prompts
      prompt: args.prompt || '',
      negative_prompt: args.negative_prompt || '',
      
      // Generation settings - use memory-safe defaults for SDXL on Mac
      steps: args.steps || 20, // Use provided steps or default to 20
      guidance_scale: args.guidance_scale || 3.0,
      denoise_strength: args.denoise_strength || 0.5,
      seed: seeds[0], // Keep the first seed for single generation compatibility
      seeds: seeds, // Use all seeds for batch generation
      batch_size: batchSize,
      width: args.width || 1024, // Use provided width or default to 1024
      height: args.height || 1024, // Use provided height or default to 1024
      
      // IP Adapter settings
      ip_weight: args.ip_adapter_weight || 0.8,
      ip_adapter_style_weight: args.ip_adapter_style_weight || 0.75,
      ip_adapter_color_weight: args.ip_adapter_color_weight || 0.85,
      
      // ControlNet settings
      use_controlnet: args.controlnet?.type !== 'none',
      controlnet_type: (args.controlnet?.type || 'lineart') as "lineart" | "softedge" | "reference",
      controlnet_weight: args.controlnet?.weight || 0.5,
      
      // Remove speed_mode - no longer used
    };
    
    console.log('Mapped ComfyUI args:', comfyArgs);
    
    // Call the actual ComfyUI function with batch generation
    const buffers = await runComfy(comfyArgs, abortSignal);
    
    // Transform the buffers to the expected format
    return buffers.map(buffer => ({ buffer }));
  } catch (error) {
    console.error('ComfyUI call failed:', error);
    console.error('ComfyUI call error details:', {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : 'No stack trace',
      args: args
    });
    throw error;
  }
}
