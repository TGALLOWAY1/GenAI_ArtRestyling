// /lib/thumbs.ts
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();

// Thumbnail sizes
const THUMB_SIZES = {
  sm: 256,
  md: 512
} as const;

type ThumbSize = keyof typeof THUMB_SIZES;

/**
 * Generate thumbnails for an image
 * @param sourcePath - Path to the source image
 * @param id - Unique identifier for the image
 * @returns Object with thumbnail paths
 */
export async function generateThumbs(sourcePath: string, id: string): Promise<{
  sm: string;
  md: string;
}> {
  try {
    // Ensure source file exists
    await fs.access(sourcePath);
    
    // Create thumbnail directory if it doesn't exist
    const thumbsDir = path.join(ROOT, 'public', 'thumbs');
    await fs.mkdir(path.join(thumbsDir, 'sm'), { recursive: true });
    await fs.mkdir(path.join(thumbsDir, 'md'), { recursive: true });
    
    const thumbPaths = {
      sm: path.join(thumbsDir, 'sm', `${id}.jpg`),
      md: path.join(thumbsDir, 'md', `${id}.jpg`)
    };
    
    // Generate small thumbnail (256px max)
    await sharp(sourcePath)
      .resize(THUMB_SIZES.sm, THUMB_SIZES.sm, {
        fit: 'inside',
        withoutEnlargement: true
      })
      .jpeg({ quality: 85 })
      .toFile(thumbPaths.sm);
    
    // Generate medium thumbnail (512px max)
    await sharp(sourcePath)
      .resize(THUMB_SIZES.md, THUMB_SIZES.md, {
        fit: 'inside',
        withoutEnlargement: true
      })
      .jpeg({ quality: 85 })
      .toFile(thumbPaths.md);
    
    // Return relative paths for manifest storage
    return {
      sm: `/thumbs/sm/${id}.jpg`,
      md: `/thumbs/md/${id}.jpg`
    };
    
  } catch (error) {
    console.error(`Failed to generate thumbnails for ${id}:`, error);
    throw new Error(`Thumbnail generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Ensure a thumbnail exists, generating it if necessary
 * @param id - Image identifier
 * @param size - Thumbnail size
 * @param sourcePath - Path to source image (required if thumb doesn't exist)
 * @returns Thumbnail path
 */
export async function ensureThumb(
  id: string, 
  size: ThumbSize, 
  sourcePath?: string
): Promise<string> {
  const thumbPath = path.join(ROOT, 'public', 'thumbs', size, `${id}.jpg`);
  const relativePath = `/thumbs/${size}/${id}.jpg`;
  
  try {
    // Check if thumbnail already exists
    await fs.access(thumbPath);
    return relativePath;
  } catch {
    // Thumbnail doesn't exist, generate it
    if (!sourcePath) {
      throw new Error(`Source path required to generate thumbnail for ${id}`);
    }
    
    try {
      await fs.access(sourcePath);
    } catch {
      throw new Error(`Source image not found: ${sourcePath}`);
    }
    
    // Ensure thumbnail directory exists
    await fs.mkdir(path.dirname(thumbPath), { recursive: true });
    
    // Generate thumbnail
    await sharp(sourcePath)
      .resize(THUMB_SIZES[size], THUMB_SIZES[size], {
        fit: 'inside',
        withoutEnlargement: true
      })
      .jpeg({ quality: 85 })
      .toFile(thumbPath);
    
    return relativePath;
  }
}

/**
 * Get thumbnail path if it exists
 * @param id - Image identifier
 * @param size - Thumbnail size
 * @returns Thumbnail path or null if doesn't exist
 */
export async function getThumbPath(id: string, size: ThumbSize): Promise<string | null> {
  const thumbPath = path.join(ROOT, 'public', 'thumbs', size, `${id}.jpg`);
  
  try {
    await fs.access(thumbPath);
    return `/thumbs/${size}/${id}.jpg`;
  } catch {
    return null;
  }
}

/**
 * Delete thumbnails for an image
 * @param id - Image identifier
 */
export async function deleteThumbs(id: string): Promise<void> {
  const thumbPaths = [
    path.join(ROOT, 'public', 'thumbs', 'sm', `${id}.jpg`),
    path.join(ROOT, 'public', 'thumbs', 'md', `${id}.jpg`)
  ];
  
  for (const thumbPath of thumbPaths) {
    try {
      await fs.unlink(thumbPath);
    } catch (error) {
      // Ignore errors if file doesn't exist
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.warn(`Failed to delete thumbnail ${thumbPath}:`, error);
      }
    }
  }
}

/**
 * Regenerate all thumbnails for existing images
 * This is useful after migration or when thumbnails are corrupted
 */
export async function regenerateAllThumbs(): Promise<{ processed: number; errors: number }> {
  const { readManifest } = await import('./manifest');
  const manifest = await readManifest();
  
  let processed = 0;
  let errors = 0;
  
  // Process originals
  for (const original of manifest.originals) {
    try {
      const sourcePath = path.join(ROOT, 'public', original.path);
      await generateThumbs(sourcePath, original.id);
      processed++;
    } catch (error) {
      console.error(`Failed to regenerate thumbnails for original ${original.id}:`, error);
      errors++;
    }
  }
  
  // Process variations
  for (const variation of manifest.variations) {
    try {
      const sourcePath = path.join(ROOT, 'public', variation.path);
      await generateThumbs(sourcePath, variation.id);
      processed++;
    } catch (error) {
      console.error(`Failed to regenerate thumbnails for variation ${variation.id}:`, error);
      errors++;
    }
  }
  
  // Process blends
  if (manifest.blends) {
    for (const blend of manifest.blends) {
      try {
        const sourcePath = path.join(ROOT, 'public', blend.path);
        await generateThumbs(sourcePath, blend.id);
        processed++;
      } catch (error) {
        console.error(`Failed to regenerate thumbnails for blend ${blend.id}:`, error);
        errors++;
      }
    }
  }
  
  return { processed, errors };
}

/**
 * Get image metadata using Sharp
 * @param imagePath - Path to the image file
 * @returns Image metadata
 */
export async function getImageMetadata(imagePath: string): Promise<{
  width: number;
  height: number;
  format: string;
  size: number;
}> {
  try {
    const stats = await fs.stat(imagePath);
    const metadata = await sharp(imagePath).metadata();
    
    return {
      width: metadata.width || 0,
      height: metadata.height || 0,
      format: metadata.format || 'unknown',
      size: stats.size
    };
  } catch (error) {
    console.error(`Failed to get metadata for ${imagePath}:`, error);
    throw new Error(`Metadata extraction failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Validate that an image file is valid and can be processed
 * @param imagePath - Path to the image file
 * @returns True if valid, false otherwise
 */
export async function validateImage(imagePath: string): Promise<boolean> {
  try {
    await sharp(imagePath).metadata();
    return true;
  } catch {
    return false;
  }
}
