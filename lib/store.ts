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

export async function appendImage(rec: ImageRec): Promise<ImageRec> { 
  const m = await readManifest(); 
  m.images.push(rec); 
  await fs.writeFile(MANIFEST, JSON.stringify(m, null, 2)); 
  return rec; 
}

export async function findImage(id: string): Promise<ImageRec | undefined> { 
  const m = await readManifest(); 
  return m.images.find((x: ImageRec) => x.id === id); 
}

export async function writeManifest(manifest: {images: ImageRec[]}): Promise<void> {
  await fs.writeFile(MANIFEST, JSON.stringify(manifest, null, 2));
}