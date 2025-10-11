// /lib/manifest.ts
import fs from "node:fs/promises";
import fssync from "node:fs";
import path from "node:path";
import type { ImageRec, VariationRec, BlendRec, Params, ParameterHistoryEntry, ParameterAnalysis } from "./types";

export type { ImageRec, VariationRec, Params };

export type Manifest = { originals: ImageRec[]; variations: VariationRec[]; blends?: BlendRec[] };

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "manifest.json");

// Simple in-process mutex to serialize writes (no external deps)
let queue = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);                                // continue even if previous rejected
  queue = run.catch(() => {}).then(() => {});                    // ensure queue stays Promise<void>
  return run;
}

// Atomic write (temp + rename)
async function writeAtomic(p: string, data: string) {
  const tmp = p + ".tmp";
  await fs.writeFile(tmp, data);
  fssync.renameSync(tmp, p);
}

export async function readManifest(): Promise<Manifest> {
  try {
    const raw = await fs.readFile(MANIFEST_PATH, "utf8");
    const m = JSON.parse(raw);
    // Basic shape normalization
    return {
      originals: Array.isArray(m.originals) ? m.originals : (m.images?.filter((x:any)=>x.type!=="variation") ?? []),
      variations: Array.isArray(m.variations) ? m.variations : (m.images?.filter((x:any)=>x.type==="variation") ?? []),
      blends: Array.isArray(m.blends) ? m.blends : [],
      experiments: Array.isArray(m.experiments) ? m.experiments : [],
      learningMode: m.learningMode ?? false,
      parameterHistory: Array.isArray(m.parameterHistory) ? m.parameterHistory : [],
      // Legacy support
      images: m.images
    };
  } catch {
    return { 
      originals: [], 
      variations: [], 
      blends: [],
      experiments: [],
      learningMode: false,
      parameterHistory: []
    };
  }
}

export async function writeManifest(m: Manifest): Promise<void> {
  // Ensure minimal fields & dedupe by id
  const uniq = <T extends {id:string}>(arr: T[]) => Object.values(Object.fromEntries(arr.map(a=>[a.id, a])));
  const clean: Manifest = {
    originals: uniq(m.originals),
    variations: uniq(m.variations),
    blends: uniq(m.blends || [])
  };
  await withLock(() => writeAtomic(MANIFEST_PATH, JSON.stringify(clean, null, 2)));
}

export async function appendVariation(v: VariationRec): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    m.variations.push(v);
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}

export async function toggleSave(id: string, saved: boolean): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    const hit = m.variations.find(v => v.id === id);
    if (hit) hit.saved = saved;
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}

export async function deleteVariation(id: string): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    const idx = m.variations.findIndex(v => v.id === id);
    if (idx >= 0) m.variations.splice(idx, 1);
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}

export async function findOriginalById(id: string) {
  const m = await readManifest();
  return m.originals.find(o => o.id === id) ?? null;
}

// Additional functions for experiments and variations
export async function findOriginal(id: string): Promise<ImageRec | undefined> {
  const result = await findOriginalById(id);
  return result === null ? undefined : result;
}

export async function findVariation(id: string): Promise<VariationRec | undefined> {
  const m = await readManifest();
  return m.variations.find(v => v.id === id);
}

export async function toggleVariationSaved(id: string, saved: boolean): Promise<void> {
  await toggleSave(id, saved);
}

// Experiment functions (stub implementations)
export async function findExperiment(id: string): Promise<any> {
  console.warn('⚠️ Experiment function not implemented yet');
  return null;
}

export async function updateExperimentStatus(id: string, status: any): Promise<any> {
  console.warn('⚠️ Experiment function not implemented yet');
  return null;
}

export async function updateExperimentProgress(id: string, completed: number, outputIds?: string[]): Promise<any> {
  console.warn('⚠️ Experiment function not implemented yet');
  return null;
}

export async function appendExperiment(experiment: any): Promise<any> {
  console.warn('⚠️ Experiment function not implemented yet');
  return experiment;
}

export async function getVariationsForOriginal(parentId: string): Promise<VariationRec[]> {
  const m = await readManifest();
  return m.variations.filter(v => v.parentId === parentId);
}

export async function updateVariationParams(id: string, params: any): Promise<VariationRec | null> {
  await toggleSave(id, true); // Mark as saved when params updated
  const variation = await findVariation(id);
  return variation ?? null;
}

export async function syncManifestWithFiles(): Promise<{ added: number; updated: number }> {
  console.warn('⚠️ Sync function not implemented yet');
  return { added: 0, updated: 0 };
}

export function generateParamHash(params: Record<string, any>): string {
  // Create deterministic hash by sorting keys and stringifying
  const sortedParams = Object.keys(params)
    .sort()
    .reduce((result, key) => {
      result[key] = params[key];
      return result;
    }, {} as Record<string, any>);
  
  const paramString = JSON.stringify(sortedParams);
  
  // Simple hash function (no crypto dependency needed)
  let hash = 0;
  for (let i = 0; i < paramString.length; i++) {
    const char = paramString.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  // Return positive 8-character hex string
  return Math.abs(hash).toString(16).padStart(8, '0').substring(0, 8);
}

export function generatePromptHash(prompt: string, negativePrompt?: string): string {
  const combined = `${prompt}|${negativePrompt || ''}`;
  return combined.length.toString();
}

// Parameter Learning Mode functions
export async function getLearningMode(): Promise<boolean> {
  const m = await readManifest();
  return m.learningMode ?? false;
}

export async function setLearningMode(enabled: boolean): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    m.learningMode = enabled;
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}

export async function recordParameterAction(entry: Omit<ParameterHistoryEntry, 'id' | 'timestamp'>): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    
    // Initialize arrays if they don't exist
    if (!m.parameterHistory) {
      m.parameterHistory = [];
    }
    
    const historyEntry: ParameterHistoryEntry = {
      id: `hist_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      timestamp: Date.now(),
      ...entry
    };
    
    m.parameterHistory.push(historyEntry);
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}

export async function getParameterHistory(): Promise<ParameterHistoryEntry[]> {
  const m = await readManifest();
  return m.parameterHistory ?? [];
}

export async function analyzeParameterSuccess(): Promise<ParameterAnalysis> {
  const history = await getParameterHistory();
  
  if (history.length === 0) {
    return {
      totalTracked: 0,
      totalSaved: 0,
      totalDeleted: 0,
      successRate: 0,
      presetStats: [],
      paramStats: {
        denoise_strength: [],
        ip_adapter_weight: [],
        guidance_scale: []
      }
    };
  }
  
  const totalSaved = history.filter(h => h.action === 'saved').length;
  const totalDeleted = history.filter(h => h.action === 'deleted').length;
  const successRate = totalSaved / history.length;
  
  // Analyze by preset
  const presetMap = new Map<string, { saved: number; deleted: number; name: string }>();
  history.forEach(h => {
    if (h.presetUsed) {
      const key = h.presetUsed;
      if (!presetMap.has(key)) {
        presetMap.set(key, { saved: 0, deleted: 0, name: key });
      }
      const stats = presetMap.get(key)!;
      if (h.action === 'saved') stats.saved++;
      else stats.deleted++;
    }
  });
  
  const presetStats = Array.from(presetMap.entries()).map(([key, stats]) => ({
    presetKey: key,
    presetName: stats.name,
    totalUsed: stats.saved + stats.deleted,
    saved: stats.saved,
    deleted: stats.deleted,
    successRate: stats.saved / (stats.saved + stats.deleted)
  }));
  
  // Analyze by parameter values
  const denoiseMap = new Map<number, { saved: number; deleted: number }>();
  const ipWeightMap = new Map<number, { saved: number; deleted: number }>();
  const guidanceMap = new Map<number, { saved: number; deleted: number }>();
  
  history.forEach(h => {
    const params = h.params;
    
    // Denoise strength
    if (params.denoise_strength !== undefined) {
      const val = Math.round(params.denoise_strength * 100) / 100; // Round to 2 decimals
      if (!denoiseMap.has(val)) denoiseMap.set(val, { saved: 0, deleted: 0 });
      const stats = denoiseMap.get(val)!;
      if (h.action === 'saved') stats.saved++;
      else stats.deleted++;
    }
    
    // IP Adapter weight
    if (params.ip_adapter_weight !== undefined) {
      const val = Math.round(params.ip_adapter_weight * 100) / 100;
      if (!ipWeightMap.has(val)) ipWeightMap.set(val, { saved: 0, deleted: 0 });
      const stats = ipWeightMap.get(val)!;
      if (h.action === 'saved') stats.saved++;
      else stats.deleted++;
    }
    
    // Guidance scale
    if (params.guidance_scale !== undefined) {
      const val = Math.round(params.guidance_scale * 10) / 10; // Round to 1 decimal
      if (!guidanceMap.has(val)) guidanceMap.set(val, { saved: 0, deleted: 0 });
      const stats = guidanceMap.get(val)!;
      if (h.action === 'saved') stats.saved++;
      else stats.deleted++;
    }
  });
  
  const denoiseStats = Array.from(denoiseMap.entries()).map(([value, stats]) => ({
    value,
    saved: stats.saved,
    deleted: stats.deleted,
    successRate: stats.saved / (stats.saved + stats.deleted)
  })).sort((a, b) => a.value - b.value);
  
  const ipWeightStats = Array.from(ipWeightMap.entries()).map(([value, stats]) => ({
    value,
    saved: stats.saved,
    deleted: stats.deleted,
    successRate: stats.saved / (stats.saved + stats.deleted)
  })).sort((a, b) => a.value - b.value);
  
  const guidanceStats = Array.from(guidanceMap.entries()).map(([value, stats]) => ({
    value,
    saved: stats.saved,
    deleted: stats.deleted,
    successRate: stats.saved / (stats.saved + stats.deleted)
  })).sort((a, b) => a.value - b.value);
  
  return {
    totalTracked: history.length,
    totalSaved,
    totalDeleted,
    successRate,
    presetStats,
    paramStats: {
      denoise_strength: denoiseStats,
      ip_adapter_weight: ipWeightStats,
      guidance_scale: guidanceStats
    }
  };
}

// Blend CRUD functions
export async function appendBlend(b: BlendRec): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    if (!m.blends) m.blends = [];
    m.blends.push(b);
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}

export async function findBlend(id: string): Promise<BlendRec | undefined> {
  const m = await readManifest();
  return m.blends?.find(b => b.id === id);
}

export async function getBlendsByImage(imageId: string): Promise<BlendRec[]> {
  const m = await readManifest();
  return m.blends?.filter(b => b.refs.a === imageId || b.refs.b === imageId) || [];
}

export async function toggleBlendSaved(id: string, saved: boolean): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    const blend = m.blends?.find(b => b.id === id);
    if (blend) blend.saved = saved;
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}

export async function deleteBlend(id: string): Promise<void> {
  await withLock(async () => {
    const m = await readManifest();
    if (m.blends) {
      const idx = m.blends.findIndex(b => b.id === id);
      if (idx >= 0) m.blends.splice(idx, 1);
    }
    await writeAtomic(MANIFEST_PATH, JSON.stringify(m, null, 2));
  });
}