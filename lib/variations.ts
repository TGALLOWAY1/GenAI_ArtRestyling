import fs from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { ensureThumbnail } from "./media-server";

/**
 * Creates the variations folder structure for an original image
 * Path: public/variations/{originalImageName}/
 */
export async function createVariationsFolder(originalImageName: string): Promise<string> {
  const variationsDir = path.join(process.cwd(), "public", "variations");
  const originalNameDir = slugifyForFolderName(originalImageName);
  const fullPath = path.join(variationsDir, originalNameDir);
  
  try {
    await fs.mkdir(fullPath, { recursive: true });
    console.log(`Created variations folder: ${fullPath}`);
    return fullPath;
  } catch (error) {
    console.error(`Failed to create variations folder: ${fullPath}`, error);
    throw new Error(`Failed to create variations folder: ${error}`);
  }
}

/**
 * Save a generated variation image to the variations folder
 * @param imageBuffer The generated image buffer
 * @param originalImageName The name of the original image
 * @param seed The seed used for generation
 * @param timestamp Optional timestamp for uniqueness
 * @returns The saved file path relative to the project root
 */
export async function saveVariation(
  imageBuffer: Buffer,
  originalImageName: string,
  seed: number,
  timestamp?: number
): Promise<{ savedPath: string; thumbPath?: string }> {
  const variationsDir = await createVariationsFolder(originalImageName);
  const timestampValue = timestamp || Date.now();
  const filename = `variation_${timestampValue}_${seed}_${randomUUID().slice(0, 6)}.png`;
  const filePath = path.join(variationsDir, filename);
  
  try {
    await fs.writeFile(filePath, imageBuffer);
    console.log(`Saved variation: ${filename}`);
    
    // Generate thumbnail automatically using the robust imaging pipeline
    let thumbPath: string | undefined;
    try {
      const baseNameNoExt = path.parse(filename).name;
      const thumbResult = await ensureThumbnail(filePath, baseNameNoExt);
      thumbPath = thumbResult.thumbRel; // Relative path like ".thumbs/variation_xxx@512.webp"
      console.log(`Generated thumbnail: ${thumbPath}`);
    } catch (thumbnailError) {
      console.warn(`Failed to generate thumbnail for ${filename}:`, thumbnailError);
      // Continue without thumbnail - component will fallback to full image
    }
    
    // Return path relative to IMAGES directory for manifest
    const relativePath = path.relative(path.join(process.cwd(), 'IMAGES'), filePath);
    
    return {
      savedPath: relativePath,
      thumbPath
    };
  } catch (error) {
    console.error(`Failed to save variation: ${filePath}`, error);
    throw new Error(`Failed to save variation: ${error}`);
  }
}

/**
 * Converts a filename to a folder-safe name by removing/replacing special characters
 */
function slugifyForFolderName(filename: string): string {
  return filename
    .toLowerCase()
    .replace(/[^\w\s-]/g, '') // Remove special characters except word chars, spaces, and hyphens
    .replace(/\s+/g, '-')     // Replace spaces with hyphens
    .replace(/-+/g, '-')      // Replace multiple hyphens with single hyphen
    .replace(/^-|-$/g, '');   // Remove leading/trailing hyphens
}

/**
 * Get the variations folder path for a given original image name
 */
export function getVariationsFolderPath(originalImageName: string): string {
  const variationsDir = path.join(process.cwd(), "public", "variations");
  const originalNameDir = slugifyForFolderName(originalImageName);
  return path.join(variationsDir, originalNameDir);
}

/**
 * Check if variations folder exists for an original image
 */
export async function variationsFolderExists(originalImageName: string): Promise<boolean> {
  const folderPath = getVariationsFolderPath(originalImageName);
  try {
    const stats = await fs.stat(folderPath);
    return stats.isDirectory();
  } catch {
    return false;
  }
}

/**
 * Clears all files from the variations folder for a specific original image
 * Used when regenerating variations for the same image
 */
export async function clearVariationsFolder(originalImageName: string): Promise<void> {
  const folderPath = getVariationsFolderPath(originalImageName);
  
  if (!(await variationsFolderExists(originalImageName))) {
    return; // Folder doesn't exist, nothing to clear
  }
  
  try {
    const files = await fs.readdir(folderPath);
    const deletePromises = files
      .filter(file => file.endsWith('.png') || file.endsWith('.jpg') || file.endsWith('.jpeg'))
      .map(file => fs.unlink(path.join(folderPath, file)));
    
    await Promise.all(deletePromises);
    console.log(`Cleared ${deletePromises.length} files from variations folder: ${folderPath}`);
  } catch (error) {
    console.error(`Failed to clear variations folder: ${folderPath}`, error);
    throw new Error(`Failed to clear variations folder: ${error}`);
  }
}

/**
 * Get all variations for a specific original image
 */
export async function getVariationsForImage(originalImageName: string): Promise<string[]> {
  const folderPath = getVariationsFolderPath(originalImageName);
  
  if (!(await variationsFolderExists(originalImageName))) {
    return [];
  }
  
  try {
    const files = await fs.readdir(folderPath);
    return files
      .filter(file => file.endsWith('.png') || file.endsWith('.jpg') || file.endsWith('.jpeg'))
      .map(file => path.join(folderPath, file));
  } catch (error) {
    console.error(`Failed to read variations folder: ${folderPath}`, error);
    return [];
  }
}
