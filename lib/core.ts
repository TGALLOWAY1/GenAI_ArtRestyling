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
const UPLOADS_PATH = 'public/uploads';
const THUMBS_PATH = 'public/thumbs';
const IMAGES_PATH = 'public/IMAGES/ORIGINALS';

// Ensure directories exist
async function ensureDirectories() {
  await fs.mkdir(UPLOADS_PATH, { recursive: true });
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
    const existingImage = manifest.originals.find(img => img.path === `/uploads/sources/${file}`);
    if (!existingImage) {
      const fullPath = `/uploads/sources/${file}`;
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

// Generate variations using OpenAI (deprecated - use /api/generate-preview)
export async function createVariations(input: {
  sourceId: string;
  prompt: string;
  negative_prompt?: string;
  params: Params;
  batch: number;
}, abortSignal?: AbortSignal): Promise<VariationRec[]> {
  throw new Error('Use /api/generate-preview instead of createVariations');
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
