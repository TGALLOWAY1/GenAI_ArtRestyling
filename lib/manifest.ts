// /lib/manifest.ts - Simplified manifest for 4-page design
import fs from "fs/promises";
import fssync from "fs";
import path from "path";
import type { ImageRec, VariationRec, Params } from "./types";

export type { ImageRec, VariationRec, Params };

export type Manifest = { originals: ImageRec[]; variations: VariationRec[] };

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "manifest.json");

// Simple in-process mutex to serialize writes (no external deps)
let queue = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);                                // continue even if previous rejected
  queue = run.catch(() => {}).then(() => {});                    // ensure queue stays Promise<void>
  return run;
}

// Alternative simpler lock mechanism
let isLocked = false;
async function withSimpleLock<T>(fn: () => Promise<T>): Promise<T> {
  while (isLocked) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  isLocked = true;
  try {
    return await fn();
  } finally {
    isLocked = false;
  }
}

// Atomic write helper
async function writeAtomic(filePath: string, content: string): Promise<void> {
  const tempPath = `${filePath}.tmp.${Date.now()}`;
  await fs.writeFile(tempPath, content, 'utf8');
  await fs.rename(tempPath, filePath);
}

// Read manifest with fallback to empty structure
export async function readManifest(): Promise<Manifest> {
  try {
    const content = await fs.readFile(MANIFEST_PATH, 'utf8');
    const parsed = JSON.parse(content);
    
    // Ensure we have the required arrays
    return {
      originals: parsed.originals || [],
      variations: parsed.variations || []
    };
  } catch (error) {
    // If file doesn't exist or is corrupted, return empty manifest
    return {
      originals: [],
      variations: []
    };
  }
}

// Write manifest atomically
export async function writeManifest(manifest: Manifest): Promise<void> {
  await withLock(async () => {
    await writeAtomic(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  });
}

// Add a new original image
export async function appendOriginal(image: ImageRec): Promise<void> {
  await withSimpleLock(async () => {
    const manifest = await readManifest();
    manifest.originals.push(image);
    await writeManifest(manifest);
  });
}

// Add a new variation
export async function appendVariation(variation: VariationRec): Promise<void> {
  await withLock(async () => {
    const manifest = await readManifest();
    manifest.variations.push(variation);
    await writeManifest(manifest);
  });
}

// Find original by ID
export async function findOriginalById(id: string): Promise<ImageRec | undefined> {
  const manifest = await readManifest();
  return manifest.originals.find(img => img.id === id);
}

// Find variation by ID
export async function findVariationById(id: string): Promise<VariationRec | undefined> {
  const manifest = await readManifest();
  return manifest.variations.find(variation => variation.id === id);
}

// Get variations for a specific original
export async function getVariationsForOriginal(originalId: string): Promise<VariationRec[]> {
  const manifest = await readManifest();
  return manifest.variations.filter(variation => variation.parentId === originalId);
}

// Delete an original image (soft delete)
export async function deleteOriginal(id: string): Promise<void> {
  await withLock(async () => {
    const manifest = await readManifest();
    const index = manifest.originals.findIndex(img => img.id === id);
    if (index !== -1) {
      manifest.originals[index].archived = true;
      await writeManifest(manifest);
    }
  });
}

// Delete a variation (soft delete)
export async function deleteVariation(id: string): Promise<void> {
  await withLock(async () => {
    const manifest = await readManifest();
    const index = manifest.variations.findIndex(variation => variation.id === id);
    if (index !== -1) {
      manifest.variations[index].archived = true;
      await writeManifest(manifest);
    }
  });
}

// Restore an original image
export async function restoreOriginal(id: string): Promise<void> {
  await withLock(async () => {
    const manifest = await readManifest();
    const index = manifest.originals.findIndex(img => img.id === id);
    if (index !== -1) {
      manifest.originals[index].archived = false;
      await writeManifest(manifest);
    }
  });
}

// Restore a variation
export async function restoreVariation(id: string): Promise<void> {
  await withLock(async () => {
    const manifest = await readManifest();
    const index = manifest.variations.findIndex(variation => variation.id === id);
    if (index !== -1) {
      manifest.variations[index].archived = false;
      await writeManifest(manifest);
    }
  });
}

// Update series tags for multiple images
// Get the next available series number for a given base name
export async function getNextSeriesNumber(baseName: string): Promise<number> {
  const manifest = await readManifest();
  
  // Find all series that start with the base name followed by a space and number
  const seriesPattern = new RegExp(`^${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s+(\\d+)$`);
  
  const existingNumbers = new Set<number>();
  
  // Check originals
  manifest.originals.forEach(img => {
    if (img.series_tags && seriesPattern.test(img.series_tags)) {
      const match = img.series_tags.match(seriesPattern);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num)) {
          existingNumbers.add(num);
        }
      }
    }
  });
  
  // Check variations
  manifest.variations.forEach(variation => {
    if (variation.series_tags && seriesPattern.test(variation.series_tags)) {
      const match = variation.series_tags.match(seriesPattern);
      if (match) {
        const num = parseInt(match[1], 10);
        if (!isNaN(num)) {
          existingNumbers.add(num);
        }
      }
    }
  });
  
  // Find the next available number
  let nextNumber = 1;
  while (existingNumbers.has(nextNumber)) {
    nextNumber++;
  }
  
  return nextNumber;
}

// Generate series name with automatic numbering
export async function generateSeriesName(baseName: string): Promise<string> {
  const nextNumber = await getNextSeriesNumber(baseName);
  return `${baseName} ${nextNumber}`;
}

// Get all active (non-archived) images
export async function getActiveImages(): Promise<{ originals: ImageRec[]; variations: VariationRec[] }> {
  const manifest = await readManifest();
  return {
    originals: manifest.originals.filter(img => !img.archived),
    variations: manifest.variations.filter(variation => !variation.archived)
  };
}

// Get all archived images
export async function getArchivedImages(): Promise<{ originals: ImageRec[]; variations: VariationRec[] }> {
  const manifest = await readManifest();
  return {
    originals: manifest.originals.filter(img => img.archived),
    variations: manifest.variations.filter(variation => variation.archived)
  };
}

// Soft delete multiple images by ID
export async function softDelete(ids: string[]): Promise<void> {
  const manifest = await readManifest();
  
  // Mark originals as archived
  manifest.originals.forEach(img => {
    if (ids.includes(img.id)) {
      img.archived = true;
    }
  });
  
  // Mark variations as archived
  manifest.variations.forEach(variation => {
    if (ids.includes(variation.id)) {
      variation.archived = true;
    }
  });
  
  await writeManifest(manifest);
}

// Remove a series by clearing series_tags for all images in that series
export async function removeSeries(seriesName: string): Promise<void> {
  const manifest = await readManifest();
  
  // Clear series_tags for originals in this series
  manifest.originals.forEach(img => {
    if (img.series_tags === seriesName) {
      img.series_tags = undefined;
    }
  });
  
  // Clear series_tags for variations in this series
  manifest.variations.forEach(variation => {
    if (variation.series_tags === seriesName) {
      variation.series_tags = undefined;
    }
  });
  
  await writeManifest(manifest);
}

// Update draft edit params for an image (non-destructive)
export async function updateDraftEditParams(imageId: string, editParams: any): Promise<void> {
  await withLock(async () => {
    const manifest = await readManifest();
    
    // Update original
    const originalIndex = manifest.originals.findIndex(img => img.id === imageId);
    if (originalIndex !== -1) {
      manifest.originals[originalIndex].draftEditParams = editParams;
    }
    
    // Update variation if it exists
    const variationIndex = manifest.variations.findIndex(variation => variation.id === imageId);
    if (variationIndex !== -1) {
      manifest.variations[variationIndex].draftEditParams = editParams;
    }
    
    await writeManifest(manifest);
  });
}