// /lib/blend-utils.ts
// Utility functions for blend operations

import path from 'path';
import type { Manifest } from './types';

/**
 * Compute N evenly-spaced values between start and end
 * @param start Starting value
 * @param end Ending value  
 * @param count Number of values to generate
 * @returns Array of evenly-spaced values
 */
export function linspace(start: number, end: number, count: number): number[] {
  if (count <= 0) return [];
  if (count === 1) return [start];
  
  const step = (end - start) / (count - 1);
  return Array.from({ length: count }, (_, i) => start + i * step);
}

/**
 * Generate blend filename: blend_{ts}_{i}_t{VAL}.png
 * @param ts Timestamp
 * @param index Index in batch
 * @param t Blend value (0-1)
 * @returns Formatted filename
 */
export function blendFilename(ts: number, index: number, t: number): string {
  const tStr = t.toFixed(2);
  return `blend_${ts}_${index}_t${tStr}.png`;
}

/**
 * Resolve image path from manifest (support originals, variations, blends, temp)
 * @param id Image ID to resolve
 * @param manifest Manifest data
 * @returns Resolved path or null if not found
 */
export function resolveImagePath(id: string, manifest: Manifest): string | null {
  // Check originals
  const original = manifest.originals.find(img => img.id === id);
  if (original) return original.path;
  
  // Check variations
  const variation = manifest.variations.find(v => v.id === id);
  if (variation) return variation.path;
  
  // Check blends
  const blend = manifest.blends?.find(b => b.id === id);
  if (blend) return blend.path;
  
  return null;
}

/**
 * Get absolute file path for an image
 * @param relativePath Relative path from manifest
 * @returns Absolute file path
 */
export function getAbsolutePath(relativePath: string): string {
  const root = process.cwd();
  
  // Handle different path formats
  if (relativePath.startsWith('/IMAGES/')) {
    return path.join(root, 'IMAGES', relativePath.slice(8));
  } else if (relativePath.startsWith('/uploads/')) {
    return path.join(root, 'public', relativePath.slice(1));
  } else if (relativePath.startsWith('/')) {
    return path.join(root, 'public', relativePath.slice(1));
  } else {
    return path.join(root, 'public', relativePath);
  }
}

/**
 * Calculate contain+center dimensions for two images
 * @param imgA First image dimensions
 * @param imgB Second image dimensions
 * @returns Target dimensions and positioning
 */
export function calculateContainDimensions(
  imgA: { width: number; height: number },
  imgB: { width: number; height: number }
): {
  targetWidth: number;
  targetHeight: number;
  scaleA: number;
  scaleB: number;
  offsetA: { x: number; y: number };
  offsetB: { x: number; y: number };
} {
  // Use the larger dimensions as target
  const targetWidth = Math.max(imgA.width, imgB.width);
  const targetHeight = Math.max(imgA.height, imgB.height);
  
  // Calculate scale factors for contain fit
  const scaleA = Math.min(targetWidth / imgA.width, targetHeight / imgA.height);
  const scaleB = Math.min(targetWidth / imgB.width, targetHeight / imgB.height);
  
  // Calculate scaled dimensions
  const scaledWidthA = imgA.width * scaleA;
  const scaledHeightA = imgA.height * scaleA;
  const scaledWidthB = imgB.width * scaleB;
  const scaledHeightB = imgB.height * scaleB;
  
  // Center the scaled images
  const offsetA = {
    x: (targetWidth - scaledWidthA) / 2,
    y: (targetHeight - scaledHeightA) / 2
  };
  
  const offsetB = {
    x: (targetWidth - scaledWidthB) / 2,
    y: (targetHeight - scaledHeightB) / 2
  };
  
  return {
    targetWidth,
    targetHeight,
    scaleA,
    scaleB,
    offsetA,
    offsetB
  };
}

/**
 * Generate thumbnail path for a blend file
 * @param blendPath Original blend path
 * @returns Thumbnail path
 */
export function getBlendThumbPath(blendPath: string): string {
  const ext = path.extname(blendPath);
  const base = path.basename(blendPath, ext);
  const dir = path.dirname(blendPath);
  
  // Convert to thumbnails directory
  if (dir.includes('/IMAGES/')) {
    return dir.replace('/IMAGES/', '/IMAGES/.thumbs/') + `/${base}@512.webp`;
  } else {
    return `/IMAGES/.thumbs/${base}@512.webp`;
  }
}

/**
 * Check if a path is a temporary blend file
 * @param path File path to check
 * @returns True if temporary blend file
 */
export function isTempBlendPath(path: string): boolean {
  return path.includes('/.temp/blend_') && path.endsWith('.png');
}

/**
 * Extract blend parameters from filename
 * @param filename Blend filename
 * @returns Parsed parameters or null
 */
export function parseBlendFilename(filename: string): {
  timestamp: number;
  index: number;
  t: number;
} | null {
  const match = filename.match(/blend_(\d+)_(\d+)_t([\d.]+)\.png/);
  if (!match) return null;
  
  return {
    timestamp: parseInt(match[1]),
    index: parseInt(match[2]),
    t: parseFloat(match[3])
  };
}
