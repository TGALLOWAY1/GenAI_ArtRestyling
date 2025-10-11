// DEPRECATED WRITE PATHS — all manifest writes are centralized in /lib/manifest.ts
// This file now serves as a compatibility shim for existing imports
import fs from "fs/promises";

type ImageRec = { 
  id: string; 
  type: "hero" | "variant"; 
  parentId?: string; 
  path: string; 
  createdAt: number; 
  params?: Record<string, unknown>; 
  tags?: string[] 
};

const MANIFEST = "manifest.json";

export async function readManifest(): Promise<{images: ImageRec[]}> { 
  try { 
    return JSON.parse(await fs.readFile(MANIFEST, "utf8")); 
  } catch { 
    return { images: [] }; 
  } 
}

// DEPRECATED: Use readManifest from @/lib/manifest instead
export async function appendImage(rec: ImageRec): Promise<ImageRec> { 
  console.warn('⚠️  DEPRECATED: appendImage - use appendVariation from @/lib/manifest');
  const { appendVariation } = await import('./manifest');
  
  // Convert legacy format to new format
  const variation = {
    id: rec.id,
    type: "variation" as const,
    parentId: rec.parentId || '',
    path: rec.path,
    width: 1024, // Default
    height: 1024, // Default  
    mime: 'image/png', // Default
    createdAt: rec.createdAt,
    thumb: rec.path,
    saved: false,
    prompt: rec.params?.prompt?.toString() || '',
    negative_prompt: rec.params?.negative_prompt?.toString(),
    params: rec.params
  };
  
  await appendVariation(variation);
  return rec;
}

// DEPRECATED: Use findOriginalById from @/lib/manifest instead  
export async function findImage(id: string): Promise<ImageRec | undefined> { 
  console.warn('⚠️  DEPRECATED: findImage - use findOriginalById from @/lib/manifest');
  const { findOriginalById } = await import('./manifest');
  const original = await findOriginalById(id);
  if (!original) return undefined;
  
  // Convert new format back to legacy format
  return {
    id: original.id,
    type: "hero",
    path: original.path,
    createdAt: original.createdAt,
    params: {},
    tags: []
  };
}

// DEPRECATED: Use writeManifest from @/lib/manifest instead
export async function writeManifest(manifest: {images: ImageRec[]}): Promise<void> {
  console.warn('⚠️  DEPRECATED: writeManifest - use writeManifest from @/lib/manifest');
  const { writeManifest: newWriter } = await import('./manifest');
  
  // Convert legacy format to new format
  const newManifest = {
    originals: manifest.images.filter(img => img.type === 'hero').map(img => ({
      id: img.id,
      path: img.path,
      width: 1024,
      height: 1024,
      mime: 'image/png',
      createdAt: img.createdAt
    })),
    variations: manifest.images.filter(img => img.type === 'variant').map(img => ({
      id: img.id,
      type: "variation" as const,
      parentId: img.parentId || '',
      path: img.path,
      width: 1024,
      height: 1024,
      mime: 'image/png',
      createdAt: img.createdAt,
      thumb: img.path,
      saved: false,
      prompt: img.params?.prompt?.toString() || '',
      negative_prompt: img.params?.negative_prompt?.toString(),
      params: img.params
    }))
  };
  
  return newWriter(newManifest);
}

/**
 * Clean up manifest entries that reference missing files
 * Returns the number of entries removed
 */
export async function cleanupMissingFiles(): Promise<number> {
  const manifest = await readManifest();
  
  const validImages: ImageRec[] = [];
  let removedCount = 0;
  
  for (const image of manifest.images) {
    try {
      const filePath = `public${image.path}`;
      await fs.access(filePath);
      validImages.push(image);
    } catch {
      console.log(`Removing manifest entry for missing file: ${image.path}`);
      removedCount++;
    }
  }
  
  if (removedCount > 0) {
    const cleanedManifest = { images: validImages };
    await fs.writeFile(MANIFEST, JSON.stringify(cleanedManifest, null, 2));
    console.log(`Cleaned manifest: removed ${removedCount} entries for missing files`);
  }
  
  return removedCount;
}

/**
 * Find original image by ID from manifest
 * Compatible with both new and legacy formats
 */
export async function findOriginalById(id: string): Promise<ImageRec | undefined> {
  const m = await readManifest();
  
  // Try legacy format first (hero/variant)
  const legacyImage = m.images?.find((x: any) => x.id === id && (x.type === "hero" || x.type === "original"));
  if (legacyImage) {
    return {
      id: legacyImage.id,
      type: "original",
      path: legacyImage.path,
      width: legacyImage.width || 1024,
      height: legacyImage.height || 1024,
      mime: legacyImage.mime || "image/jpeg",
      createdAt: legacyImage.createdAt,
      tags: legacyImage.tags || []
    };
  }
  
  // Try new format
  const original = m.images?.find((x: any) => x.id === id && x.type === "original");
  return original;
}

/**
 * Add a variation to manifest
 * Compatible with both new and legacy formats
 */
export async function appendVariation(variation: any): Promise<any> {
  const m = await readManifest();
  
  // Convert variation to legacy format for compatibility
  const legacyVariation: ImageRec = {
    id: variation.id,
    type: "variant",
    parentId: variation.parentId,
    path: variation.path,
    createdAt: variation.createdAt,
    params: {
      prompt: variation.prompt,
      negative_prompt: variation.negative_prompt,
      width: variation.width,
      height: variation.height,
      steps: variation.steps,
      guidance_scale: variation.guidance_scale,
      denoise_strength: variation.denoise_strength,
      seed: variation.seed,
      fp16: variation.params?.fp16,
      tileVAE: variation.params?.tileVAE
    },
    tags: ["variation", `seed-${variation.seed}`],
    ...(variation.thumb && { thumb: variation.thumb }),
    ...(variation.width && { width: variation.width }),
    ...(variation.height && { height: variation.height }),
    ...(variation.mime && { mime: variation.mime })
  };
  
  m.images.push(legacyVariation);
  await fs.writeFile(MANIFEST, JSON.stringify(m, null, 2));
  return legacyVariation;
}