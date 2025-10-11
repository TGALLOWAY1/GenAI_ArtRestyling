// /lib/media.ts - Main media module (CLIENT-SAFE ONLY)
// This file contains ONLY client-safe functions that can be used in components

// Client-safe functions (available everywhere)
export { 
  mediaUrl,
  getMimeType,
  isImage,
  getThumbnailPath,
  getVariationThumbUrl,
  getAspectRatio,
  getCacheBuster,
  getFilename,
  isPathAllowed,
  getMimeByExt
} from './media-client';

// Stable JSON + short hash for filenames
export function canonicalParams(obj: any): string {
  return JSON.stringify(obj, Object.keys(obj).sort());
}

export function shortHash(str: string): string {
  // djb2-ish short hash
  let h = 5381; 
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  const u = (h >>> 0).toString(36);
  return u.slice(0, 8);
}
