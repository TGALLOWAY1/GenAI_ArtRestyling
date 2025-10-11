// /lib/media-client.ts - CLIENT-SAFE Media URL helpers
// This file contains only client-safe functions (no Sharp dependencies)

import path from 'path';

/**
 * Generate proper media URL for serving images
 * Routes requests through /api/media for consistent headers and caching
 */
export function mediaUrl(filePath: string): string {
  if (!filePath) return '';
  
  // If the path is already a URL (starts with /api/), return it as-is
  if (filePath.startsWith('/api/')) {
    return filePath;
  }
  
  // Remove leading slash if present for consistent path handling
  const cleanPath = filePath.startsWith('/') ? filePath.slice(1) : filePath;
  
  // Log for debugging
  if (typeof window !== 'undefined') {
    console.log('mediaUrl input:', filePath);
    console.log('mediaUrl cleanPath:', cleanPath);
  }
  
  // Use proper URL encoding for the entire path
  const finalUrl = `/api/media/${encodeURIComponent(cleanPath)}`;
  
  if (typeof window !== 'undefined') {
    console.log('mediaUrl final URL:', finalUrl);
  }
  
  return finalUrl;
}

/**
 * Get MIME type from file extension (client-safe)
 */
export function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.png':
      return 'image/png';
    case '.webp':
      return 'image/webp';
    case '.gif':
      return 'image/gif';
    case '.svg':
      return 'image/svg+xml';
    default:
      return 'application/octet-stream';
  }
}

/**
 * Check if file is an image based on extension
 */
export function isImage(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  return ['.jpg', '.jpeg', '.png', '.webp', '.gif', '.svg'].includes(ext);
}

/**
 * Generate thumbnail path for an image (client-safe)
 */
export function getThumbnailPath(filePath: string): string {
  if (!isImage(filePath)) return filePath;
  
  const ext = path.extname(filePath);
  const basename = path.basename(filePath, ext);
  const dirname = path.dirname(filePath);
  
  return path.join(dirname, '.thumbs', `${basename}@512.webp`);
}

/**
 * Get variation thumbnail URL
 */
export function getVariationThumbUrl(variation: any): string {
  const thumbPath = variation.thumb || variation.path;
  return mediaUrl(thumbPath);
}

/**
 * Get aspect ratio for container sizing
 */
export function getAspectRatio(width: number, height: number): string {
  if (!width || !height) return 'aspect-square';
  return `${width}/${height}`;
}

/**
 * Generate cache buster for debug mode
 */
export function getCacheBuster(): string {
  return Date.now().toString();
}

/**
 * Get filename from path (client-safe)
 */
export function getFilename(path: string): string {
  const parts = path.split('/');
  return parts[parts.length - 1] || 'filename';
}

/**
 * Check if path is allowed for media access
 */
export function isPathAllowed(path: string): boolean {
  // Basic security check - no parent directory traversal
  return !path.includes('..') && !path.includes('~') && path.length > 0;
}

/**
 * Get MIME type by extension (alias for compatibility)
 */
export function getMimeByExt(filename: string): string {
  return getMimeType(filename);
}