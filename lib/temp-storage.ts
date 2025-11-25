// Simple temp storage implementation for variations
import fs from 'fs/promises';
import path from 'path';

const TEMP_DIR = 'public/temp/variations';

export async function saveVariationToTemp(data: Buffer, id: string): Promise<string> {
  await fs.mkdir(TEMP_DIR, { recursive: true });
  const tempPath = path.join(TEMP_DIR, `${id}.png`);
  await fs.writeFile(tempPath, data);
  return tempPath;
}

export function getTempFileUrl(tempPath: string): string {
  return tempPath.replace('public', '');
}

export function isTempPath(filePath: string): boolean {
  return filePath.includes('/temp/');
}

export async function moveVariationToPermanent(
  tempPath: string,
  id: string,
  parentId: string
): Promise<{ permanentPath: string; thumbPath?: string }> {
  const permanentDir = 'public/uploads/variations';
  await fs.mkdir(permanentDir, { recursive: true });
  
  const permanentPath = path.join(permanentDir, `${id}.png`);
  await fs.rename(tempPath, permanentPath);
  
  return {
    permanentPath: permanentPath.replace('public', ''),
    thumbPath: undefined // No thumbnail for now
  };
}

export async function deleteTempVariation(tempPath: string): Promise<void> {
  try {
    await fs.unlink(tempPath);
  } catch (error) {
    console.warn(`Failed to delete temp file ${tempPath}:`, error);
  }
}
