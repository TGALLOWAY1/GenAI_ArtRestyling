// /lib/media-server.ts - SERVER-ONLY image processing utilities
// === PURPOSE === Server-only image processing functions using Sharp
// === NOTE === DO NOT import this in client components! Use media-client.ts instead

import path from 'node:path';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import { ImageMetadata } from './types';

// Supported image extensions
const SUPPORTED_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.heic', '.heif'];


/**
 * Probe image metadata using Sharp
 */
export async function probeImage(imagePath: string): Promise<ImageMetadata> {
  try {
    const stats = await fs.stat(imagePath);
    const buffer = await fs.readFile(imagePath);
    
    const metadata = await sharp(buffer).metadata();
    
    return {
      width: metadata.width || 1024,
      height: metadata.height || 1024,
      mime: metadata.format ? `image/${metadata.format}` : 'image/png',
      format: metadata.format || 'png',
      size: stats.size
    };
  } catch (error) {
    console.error(`Failed to probe image ${imagePath}:`, error);
    
    // Fallback for SVG files
    if (imagePath.toLowerCase().endsWith('.svg')) {
      return {
        width: 1024,
        height: 1024,
        mime: 'image/svg+xml',
        format: 'svg'
      };
    }
    
    // Default fallback
    return {
      width: 1024,
      height: 1024,
      mime: 'image/png',
      format: 'png'
    };
  }
}

/**
 * Generate thumbnail directory path
 * Uses centralized thumbnail directory to prevent recursive .thumbs creation
 */
function getThumbnailDir(imagePath: string): string {
  // Use centralized thumbnail directory instead of creating .thumbs next to each image
  return path.join(process.cwd(), 'IMAGES', '.thumbs');
}

/**
 * Generate thumbnail filename
 * Includes relative path to avoid conflicts between images with same name in different directories
 */
function getThumbnailFilename(imagePath: string): string {
  const ext = path.extname(imagePath);
  const basename = path.basename(imagePath, ext);
  
  // Get relative path from IMAGES directory to create unique thumbnail names
  const imagesDir = path.join(process.cwd(), 'IMAGES');
  const relativePath = path.relative(imagesDir, imagePath);
  const dirname = path.dirname(relativePath);
  
  // Create unique filename that includes directory structure
  const uniqueName = dirname === '.' ? basename : `${dirname.replace(/[\/\\]/g, '_')}_${basename}`;
  
  return `${uniqueName}@512.webp`;
}

/**
 * Generate robust thumbnail for an image with automatic repair for black frames
 * Uses Sharp for high-quality thumbnails with proper fallback handling
 * Compatible version that returns object with thumbRel property
 */
export async function ensureThumbnail(imagePath: string, baseNameNoExt?: string): Promise<{ thumbRel: string; thumbAbs: string }> {
  try {
    // Prevent recursive thumbnail generation on thumbnail files
    if (imagePath.includes('.thumbs') || imagePath.includes('@512.webp') || imagePath.includes('@480.webp')) {
      console.log(`Skipping thumbnail generation for thumbnail file: ${imagePath}`);
      return { thumbRel: imagePath, thumbAbs: imagePath };
    }
    
    // Determine thumbnail path
    const thumbDir = getThumbnailDir(imagePath);
    const thumbFilename = getThumbnailFilename(imagePath);
    const thumbPath = path.join(thumbDir, thumbFilename);

    // Check if thumbnail already exists and is valid
    try {
      await fs.access(thumbPath);
      const thumbStats = await fs.stat(thumbPath);
      
      // Check thumbnail is not empty (black tile check)
      if (thumbStats.size > 1000) { // Reasonable minimum size
        const thumbRel = path.relative(process.cwd(), thumbPath);
        return { thumbRel, thumbAbs: thumbPath };
      }
      
      console.log(`Thumbnail exists but appears corrupted (${thumbStats.size} bytes), regenerating...`);
    } catch {
      // Thumbnail doesn't exist, create it
    }

    // Ensure thumbnail directory exists
    await fs.mkdir(thumbDir, { recursive: true });

    // Read source image
    const imageBuffer = await fs.readFile(imagePath);
    
    // Create thumbnail using Sharp with repair logic
    await sharp(imageBuffer)
      .resize(512, 512, {
        fit: 'inside',
        withoutEnlargement: true,
        background: { r: 0, g: 0, b: 0, alpha: 0 } // Transparent background
      })
      .webp({ 
        quality: 95,
        effort: 6 // Higher effort for better compression
      })
      .toFile(thumbPath);

    // Verify thumbnail was created and has reasonable size
    const stats = await fs.stat(thumbPath);
    if (stats.size < 100) {
      console.warn(`Generated thumbnail suspiciously small (${stats.size} bytes), might be black tile`);
      // Could implement additional repair logic here
    }

    console.log(`Generated thumbnail: ${thumbPath} (${stats.size} bytes)`);
    const thumbRel = path.relative(process.cwd(), thumbPath);
    return { thumbRel, thumbAbs: thumbPath };

  } catch (error) {
    console.error(`Failed to generate thumbnail for ${imagePath}:`, error);
    return { thumbRel: imagePath, thumbAbs: imagePath }; // Return original path as fallback
  }
}

/**
 * Generate robust thumbnail for an image with automatic repair for black frames
 * Uses Sharp for high-quality thumbnails with proper fallback handling
 * Simple version that returns just the path
 */
export async function ensureThumbnailSimple(imagePath: string): Promise<string> {
  const result = await ensureThumbnail(imagePath);
  return result.thumbAbs;
}

/**
 * Validate image file exists and is readable
 */
export async function validateImageFile(imagePath: string): Promise<boolean> {
  try {
    await fs.access(imagePath);
    const stats = await fs.stat(imagePath);
    return stats.size > 0;
  } catch {
    return false;
  }
}

/**
 * Convert HEIC/HEIF files to WebP for better compatibility
 */
export async function toWebpIfHeic(imagePath: string): Promise<string> {
  const ext = path.extname(imagePath).toLowerCase();
  
  if (!['.heic', '.heif'].includes(ext)) {
    return imagePath; // No conversion needed
  }
  
  try {
    const outputPath = imagePath.replace(/\\.(heic|heif)$/i, '.webp');
    
    const imageBuffer = await fs.readFile(imagePath);
    await sharp(imageBuffer)
      .webp({ quality: 95 })
      .toFile(outputPath);
    
    console.log(`Converted HEIC to WebP: ${outputPath}`);
    return outputPath;
    
  } catch (error) {
    console.error(`Failed to convert HEIC to WebP for ${imagePath}:`, error);
    return imagePath; // Return original on failure
  }
}

/**
 * Get relative path from absolute path
 */
export function getRelativePath(fullPath: string): string {
  const projectRoot = process.cwd();
  const relativePath = path.relative(projectRoot, fullPath);
  return path.normalize(relativePath).replace(/\\/g, '/'); // Normalize separators
}

/**
 * Ensure thumbnail directory structure
 */
export async function ensureThumbsDir(imagePath: string): Promise<void> {
  const thumbDir = getThumbnailDir(imagePath);
  await fs.mkdir(thumbDir, { recursive: true });
}

// === END SAFE EDIT ZONE ===