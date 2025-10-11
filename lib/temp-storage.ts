// /lib/temp-storage.ts - Temporary storage system for unsaved variations
// === CURSOR: PURPOSE === Handle temporary storage of variations until user saves them

import fs from 'fs/promises';
import path from 'path';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { ensureThumbnailSimple } from './media-server';

const TEMP_DIR = path.join('IMAGES', '.temp');
const TEMP_CLEANUP_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

// Ensure temp directory exists
export async function ensureTempDir(): Promise<void> {
  await fs.mkdir(TEMP_DIR, { recursive: true });
}

// Generate unique temp filename
function generateTempFilename(seed: number): string {
  const timestamp = Date.now();
  const uuid = randomUUID().slice(0, 6);
  return `temp_${timestamp}_${seed}_${uuid}.png`;
}

// Save variation to temporary storage
export async function saveVariationToTemp(
  imageBuffer: Buffer,
  seed: number,
  parentId: string
): Promise<{
  tempPath: string;
  thumbPath?: string;
  metadata: { width: number; height: number; mime: string };
}> {
  await ensureTempDir();
  
  const filename = generateTempFilename(seed);
  const tempPath = path.join(TEMP_DIR, filename);
  
  try {
    // Save image to temp location
    await fs.writeFile(tempPath, imageBuffer);
    console.log(`Saved variation to temp: ${filename}`);
    
    // Generate metadata
    const metadata = await sharp(imageBuffer).metadata();
    const imageMetadata = {
      width: metadata.width || 512,
      height: metadata.height || 512,
      mime: `image/${metadata.format || 'png'}`
    };
    
    // Generate thumbnail
    let thumbPath: string | undefined;
    try {
      const baseNameNoExt = path.parse(filename).name;
      const thumbResult = await ensureThumbnailSimple(tempPath, baseNameNoExt);
      thumbPath = thumbResult.thumbRel;
      console.log(`Generated temp thumbnail: ${thumbPath}`);
    } catch (thumbnailError) {
      console.warn(`Failed to generate thumbnail for temp ${filename}:`, thumbnailError);
    }
    
    return {
      tempPath: path.relative(process.cwd(), tempPath),
      thumbPath,
      metadata: imageMetadata
    };
  } catch (error) {
    console.error(`Failed to save variation to temp: ${tempPath}`, error);
    throw new Error(`Failed to save variation to temp: ${error}`);
  }
}

// Move variation from temp to permanent storage
export async function moveVariationToPermanent(
  tempPath: string,
  variationId: string,
  parentId: string
): Promise<{
  permanentPath: string;
  thumbPath?: string;
}> {
  await ensureTempDir();
  
  const fullTempPath = path.isAbsolute(tempPath) ? tempPath : path.join(process.cwd(), tempPath);
  
  // Create permanent variations directory for this parent
  const parentDir = path.join('IMAGES', 'variations', parentId);
  await fs.mkdir(parentDir, { recursive: true });
  
  // Generate permanent filename
  const filename = `var_${variationId}.png`;
  const permanentPath = path.join(parentDir, filename);
  
  try {
    // Move file from temp to permanent location
    await fs.rename(fullTempPath, path.join(process.cwd(), permanentPath));
    console.log(`Moved variation from temp to permanent: ${filename}`);
    
    // Generate permanent thumbnail
    let thumbPath: string | undefined;
    try {
      const baseNameNoExt = path.parse(filename).name;
      const thumbResult = await ensureThumbnailSimple(permanentPath, baseNameNoExt);
      thumbPath = thumbResult.thumbRel;
      console.log(`Generated permanent thumbnail: ${thumbPath}`);
    } catch (thumbnailError) {
      console.warn(`Failed to generate permanent thumbnail for ${filename}:`, thumbnailError);
    }
    
    return {
      permanentPath: `/${permanentPath}`,
      thumbPath
    };
  } catch (error) {
    console.error(`Failed to move variation to permanent: ${tempPath} -> ${permanentPath}`, error);
    throw new Error(`Failed to move variation to permanent: ${error}`);
  }
}

// Delete temporary variation
export async function deleteTempVariation(tempPath: string): Promise<void> {
  try {
    const fullPath = path.isAbsolute(tempPath) ? tempPath : path.join(process.cwd(), tempPath);
    await fs.unlink(fullPath);
    console.log(`Deleted temp variation: ${tempPath}`);
  } catch (error) {
    console.warn(`Failed to delete temp variation ${tempPath}:`, error);
  }
}

// Clean up old temporary files
export async function cleanupOldTempFiles(): Promise<number> {
  await ensureTempDir();
  
  try {
    const files = await fs.readdir(TEMP_DIR);
    const now = Date.now();
    let cleanedCount = 0;
    
    for (const file of files) {
      const filePath = path.join(TEMP_DIR, file);
      const stats = await fs.stat(filePath);
      
      // Delete files older than TEMP_CLEANUP_AGE_MS
      if (now - stats.mtime.getTime() > TEMP_CLEANUP_AGE_MS) {
        await fs.unlink(filePath);
        cleanedCount++;
        console.log(`Cleaned up old temp file: ${file}`);
      }
    }
    
    console.log(`Cleaned up ${cleanedCount} old temp files`);
    return cleanedCount;
  } catch (error) {
    console.error('Failed to cleanup temp files:', error);
    return 0;
  }
}

// Get temp file URL for serving
export function getTempFileUrl(tempPath: string): string {
  const relativePath = tempPath.startsWith('/') ? tempPath.slice(1) : tempPath;
  return `/api/temp-file?path=${encodeURIComponent(relativePath)}`;
}

// Check if path is temporary
export function isTempPath(path: string): boolean {
  return path.includes('.temp') || path.includes('temp_');
}
