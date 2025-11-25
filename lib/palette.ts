import sharp from 'sharp';
import fs from 'fs/promises';
import path from 'path';
import type { PaletteColor, PaletteMeta } from './types';

export type PaletteExtractionOptions = {
  k?: number;
  algo?: "mmcq" | "kmeans" | "median-cut";
  space?: "lab" | "rgb";
  excludeNearWhiteBlack?: boolean;
  whiteThresh?: number;
  blackThresh?: number;
  maxDim?: number;
  sampleStride?: number;
};

const DEFAULT_OPTIONS: Required<PaletteExtractionOptions> = {
  k: 8,
  algo: "mmcq",
  space: "lab",
  excludeNearWhiteBlack: true,
  whiteThresh: 0.92,
  blackThresh: 0.08,
  maxDim: 1024,
  sampleStride: 1
};

/**
 * Convert RGB to hex string
 */
export function toHex(rgb: [number, number, number]): string {
  return `#${rgb.map(c => Math.round(c).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Convert RGB to Lab color space
 * Simplified conversion using sRGB to Lab approximation
 */
export function rgbToLab(rgb: [number, number, number]): [number, number, number] {
  const [r, g, blue] = rgb.map(c => c / 255);
  
  // Convert to XYZ (simplified sRGB to XYZ)
  const rLin = r <= 0.04045 ? r / 12.92 : Math.pow((r + 0.055) / 1.055, 2.4);
  const gLin = g <= 0.04045 ? g / 12.92 : Math.pow((g + 0.055) / 1.055, 2.4);
  const bLin = blue <= 0.04045 ? blue / 12.92 : Math.pow((blue + 0.055) / 1.055, 2.4);
  
  const x = rLin * 0.4124564 + gLin * 0.3575761 + bLin * 0.1804375;
  const y = rLin * 0.2126729 + gLin * 0.7151522 + bLin * 0.0721750;
  const z = rLin * 0.0193339 + gLin * 0.1191920 + bLin * 0.9503041;
  
  // Convert to Lab
  const fx = x > 0.008856 ? Math.pow(x, 1/3) : (7.787 * x + 16/116);
  const fy = y > 0.008856 ? Math.pow(y, 1/3) : (7.787 * y + 16/116);
  const fz = z > 0.008856 ? Math.pow(z, 1/3) : (7.787 * z + 16/116);
  
  const L = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const b = 200 * (fy - fz);
  
  return [L, a, b];
}

/**
 * Calculate relative luminance of RGB color
 */
export function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map(c => {
    const cNorm = c / 255;
    return cNorm <= 0.04045 ? cNorm / 12.92 : Math.pow((cNorm + 0.055) / 1.055, 2.4);
  });
  
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Simple Median Cut algorithm for color quantization
 */
function medianCutQuantize(pixels: [number, number, number][], k: number): PaletteColor[] {
  if (pixels.length === 0) return [];
  
  // Count color frequencies
  const colorMap = new Map<string, { rgb: [number, number, number], count: number }>();
  
  for (const pixel of pixels) {
    const key = `${pixel[0]},${pixel[1]},${pixel[2]}`;
    if (colorMap.has(key)) {
      colorMap.get(key)!.count++;
    } else {
      colorMap.set(key, { rgb: pixel, count: 1 });
    }
  }
  
  const colors = Array.from(colorMap.values());
  if (colors.length <= k) {
    // Not enough unique colors, return all
    const totalPixels = colors.reduce((sum, c) => sum + c.count, 0);
    return colors.map(c => ({
      hex: toHex(c.rgb),
      rgb: c.rgb,
      lab: rgbToLab(c.rgb),
      pct: (c.count / totalPixels) * 100
    })).sort((a, b) => b.pct - a.pct);
  }
  
  // Simple k-means clustering as fallback
  return kMeansQuantize(pixels, k);
}

/**
 * Simple k-means clustering for color quantization
 */
function kMeansQuantize(pixels: [number, number, number][], k: number): PaletteColor[] {
  if (pixels.length === 0) return [];
  
  // Initialize centroids randomly
  const centroids: [number, number, number][] = [];
  for (let i = 0; i < k; i++) {
    const randomPixel = pixels[Math.floor(Math.random() * pixels.length)];
    centroids.push([...randomPixel]);
  }
  
  // Iterate until convergence
  let iterations = 0;
  const maxIterations = 10;
  let clusters: [number, number, number][][] = Array(k).fill(null).map(() => []);
  
  while (iterations < maxIterations) {
    clusters = Array(k).fill(null).map(() => []);
    
    // Assign pixels to nearest centroid
    for (const pixel of pixels) {
      let minDist = Infinity;
      let closestCentroid = 0;
      
      for (let i = 0; i < centroids.length; i++) {
        const dist = Math.sqrt(
          Math.pow(pixel[0] - centroids[i][0], 2) +
          Math.pow(pixel[1] - centroids[i][1], 2) +
          Math.pow(pixel[2] - centroids[i][2], 2)
        );
        
        if (dist < minDist) {
          minDist = dist;
          closestCentroid = i;
        }
      }
      
      clusters[closestCentroid].push(pixel);
    }
    
    // Update centroids
    let converged = true;
    for (let i = 0; i < centroids.length; i++) {
      if (clusters[i].length === 0) continue;
      
      const newCentroid: [number, number, number] = [0, 0, 0];
      for (const pixel of clusters[i]) {
        newCentroid[0] += pixel[0];
        newCentroid[1] += pixel[1];
        newCentroid[2] += pixel[2];
      }
      
      newCentroid[0] /= clusters[i].length;
      newCentroid[1] /= clusters[i].length;
      newCentroid[2] /= clusters[i].length;
      
      // Check if centroid moved significantly
      const dist = Math.sqrt(
        Math.pow(newCentroid[0] - centroids[i][0], 2) +
        Math.pow(newCentroid[1] - centroids[i][1], 2) +
        Math.pow(newCentroid[2] - centroids[i][2], 2)
      );
      
      if (dist > 1) converged = false;
      
      centroids[i] = newCentroid;
    }
    
    if (converged) break;
    iterations++;
  }
  
  // Calculate final palette with percentages
  const totalPixels = pixels.length;
  const palette: PaletteColor[] = [];
  
  for (let i = 0; i < centroids.length; i++) {
    if (clusters[i] && clusters[i].length > 0) {
      palette.push({
        hex: toHex(centroids[i]),
        rgb: centroids[i],
        lab: rgbToLab(centroids[i]),
        pct: (clusters[i].length / totalPixels) * 100
      });
    }
  }
  
  return palette.sort((a, b) => b.pct - a.pct);
}

/**
 * Extract color palette from image file
 */
export async function extractPaletteFromFile(
  absPath: string, 
  options: PaletteExtractionOptions = {}
): Promise<{ colors: PaletteColor[], meta: PaletteMeta }> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  
  try {
    // Load and process image with Sharp
    const image = sharp(absPath);
    const metadata = await image.metadata();
    
    // Downscale if needed
    let processedImage = image;
    if (metadata.width && metadata.height) {
      const maxDim = Math.max(metadata.width, metadata.height);
      if (maxDim > opts.maxDim) {
        const scale = opts.maxDim / maxDim;
        const newWidth = Math.round(metadata.width * scale);
        const newHeight = Math.round(metadata.height * scale);
        processedImage = image.resize(newWidth, newHeight);
      }
    }
    
    // Get raw pixel data
    const { data, info } = await processedImage.raw().toBuffer({ resolveWithObject: true });
    
    // Sample pixels based on stride
    const pixels: [number, number, number][] = [];
    const channels = info.channels || 3;
    
    for (let i = 0; i < data.length; i += channels * opts.sampleStride) {
      if (i + 2 < data.length) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        
        // Skip transparent pixels (alpha channel)
        if (channels === 4 && data[i + 3] < 128) continue;
        
        pixels.push([r, g, b]);
      }
    }
    
    // Filter out near-white and near-black if requested
    let filteredPixels = pixels;
    if (opts.excludeNearWhiteBlack) {
      filteredPixels = pixels.filter(pixel => {
        const luminance = relativeLuminance(pixel);
        return luminance >= opts.blackThresh && luminance <= opts.whiteThresh;
      });
    }
    
    // Fallback to original pixels if filtering removed too many
    if (filteredPixels.length < pixels.length * 0.1) {
      filteredPixels = pixels;
    }
    
    // Extract palette using specified algorithm
    let colors: PaletteColor[];
    switch (opts.algo) {
      case "median-cut":
        colors = medianCutQuantize(filteredPixels, opts.k);
        break;
      case "kmeans":
        colors = kMeansQuantize(filteredPixels, opts.k);
        break;
      case "mmcq":
      default:
        colors = medianCutQuantize(filteredPixels, opts.k);
        break;
    }
    
    const meta: PaletteMeta = {
      algo: opts.algo,
      k: opts.k,
      space: opts.space,
      excludeNearWhiteBlack: opts.excludeNearWhiteBlack,
      createdAt: Date.now()
    };
    
    return { colors, meta };
    
  } catch (error) {
    console.error('Error extracting palette:', error);
    throw new Error(`Failed to extract palette: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Merge multiple palettes by finding similar colors in Lab space
 */
export function mergePalettes(palettes: PaletteColor[][], topN: number = 12): PaletteColor[] {
  if (palettes.length === 0) return [];
  if (palettes.length === 1) return palettes[0].slice(0, topN);
  
  // Flatten all colors
  const allColors = palettes.flat();
  if (allColors.length === 0) return [];
  
  // Group similar colors using Lab distance
  const groups: PaletteColor[][] = [];
  const deltaEThreshold = 7; // Perceptually similar threshold
  
  for (const color of allColors) {
    let addedToGroup = false;
    
    for (const group of groups) {
      const representative = group[0];
      const deltaE = Math.sqrt(
        Math.pow(color.lab[0] - representative.lab[0], 2) +
        Math.pow(color.lab[1] - representative.lab[1], 2) +
        Math.pow(color.lab[2] - representative.lab[2], 2)
      );
      
      if (deltaE <= deltaEThreshold) {
        group.push(color);
        addedToGroup = true;
        break;
      }
    }
    
    if (!addedToGroup) {
      groups.push([color]);
    }
  }
  
  // Merge groups and calculate weighted averages
  const mergedColors: PaletteColor[] = [];
  
  for (const group of groups) {
    if (group.length === 0) continue;
    
    // Calculate weighted average based on percentages
    const totalWeight = group.reduce((sum, c) => sum + c.pct, 0);
    
    const avgRgb: [number, number, number] = [0, 0, 0];
    const avgLab: [number, number, number] = [0, 0, 0];
    
    for (const color of group) {
      const weight = color.pct / totalWeight;
      avgRgb[0] += color.rgb[0] * weight;
      avgRgb[1] += color.rgb[1] * weight;
      avgRgb[2] += color.rgb[2] * weight;
      
      avgLab[0] += color.lab[0] * weight;
      avgLab[1] += color.lab[1] * weight;
      avgLab[2] += color.lab[2] * weight;
    }
    
    mergedColors.push({
      hex: toHex(avgRgb),
      rgb: avgRgb,
      lab: avgLab,
      pct: totalWeight
    });
  }
  
  return mergedColors
    .sort((a, b) => b.pct - a.pct)
    .slice(0, topN);
}

/**
 * Convert palette to CSS variables
 */
export function paletteToCSSVars(palette: PaletteColor[], prefix: string = "--pv"): string {
  const cssVars = palette.map((color, index) => {
    return `  ${prefix}-${index + 1}: ${color.hex}; /* ${color.pct.toFixed(1)}% */`;
  }).join('\n');
  
  return `:root {\n${cssVars}\n}`;
}

/**
 * Save palette as JSON file
 */
export async function savePaletteJSON(filePath: string, data: { colors: PaletteColor[], meta: PaletteMeta }): Promise<void> {
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * Save palette as CSS file
 */
export async function savePaletteCSS(filePath: string, cssString: string): Promise<void> {
  await fs.writeFile(filePath, cssString, 'utf8');
}

/**
 * Calculate Delta E color difference in Lab space
 */
export function deltaE(lab1: [number, number, number], lab2: [number, number, number]): number {
  return Math.sqrt(
    Math.pow(lab1[0] - lab2[0], 2) +
    Math.pow(lab1[1] - lab2[1], 2) +
    Math.pow(lab1[2] - lab2[2], 2)
  );
}
