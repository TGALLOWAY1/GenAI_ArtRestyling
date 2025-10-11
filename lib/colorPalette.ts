import sharp from 'sharp';

export interface ColorPalette {
  colors: string[];
  hexColors: string[];
  promptAddition: string;
}

/**
 * Extract dominant colors from an image using k-means clustering
 * Returns top K colors as hex values and a prompt addition
 */
export async function extractColorPalette(
  imagePath: string, 
  k: number = 5
): Promise<ColorPalette> {
  try {
    // Load and resize image for faster processing
    const imageBuffer = await sharp(imagePath)
      .resize(200, 200, { fit: 'inside', withoutEnlargement: true })
      .raw()
      .toBuffer();
    
    // Get image metadata
    const metadata = await sharp(imagePath).metadata();
    const width = metadata.width || 200;
    const height = metadata.height || 200;
    
    // Convert buffer to RGB values
    const pixels: number[][] = [];
    for (let i = 0; i < imageBuffer.length; i += 3) {
      const r = imageBuffer[i];
      const g = imageBuffer[i + 1];
      const b = imageBuffer[i + 2];
      pixels.push([r, g, b]);
    }
    
    // Simple k-means clustering
    const clusters = kMeansClustering(pixels, k);
    
    // Convert clusters to hex colors
    const hexColors = clusters.map(cluster => {
      const [r, g, b] = cluster;
      return `#${Math.round(r).toString(16).padStart(2, '0')}${Math.round(g).toString(16).padStart(2, '0')}${Math.round(b).toString(16).padStart(2, '0')}`;
    });
    
    // Create prompt addition
    const promptAddition = `color palette: ${hexColors.join(', ')}`;
    
    return {
      colors: hexColors,
      hexColors,
      promptAddition
    };
  } catch (error) {
    console.error('Failed to extract color palette:', error);
    // Return default palette if extraction fails
    return {
      colors: ['#6B4E9B', '#E2C972', '#2C8F8C', '#1B1B1F', '#A3463B'],
      hexColors: ['#6B4E9B', '#E2C972', '#2C8F8C', '#1B1B1F', '#A3463B'],
      promptAddition: 'color palette: #6B4E9B, #E2C972, #2C8F8C, #1B1B1F, #A3463B'
    };
  }
}

/**
 * Simple k-means clustering implementation
 */
function kMeansClustering(pixels: number[][], k: number, maxIterations: number = 10): number[][] {
  if (pixels.length === 0) return [];
  
  // Initialize centroids randomly
  let centroids: number[][] = [];
  for (let i = 0; i < k; i++) {
    const randomPixel = pixels[Math.floor(Math.random() * pixels.length)];
    centroids.push([...randomPixel]);
  }
  
  for (let iteration = 0; iteration < maxIterations; iteration++) {
    // Assign each pixel to the closest centroid
    const clusters: number[][][] = Array(k).fill(null).map(() => []);
    
    for (const pixel of pixels) {
      let closestCentroid = 0;
      let minDistance = distance(pixel, centroids[0]);
      
      for (let i = 1; i < k; i++) {
        const dist = distance(pixel, centroids[i]);
        if (dist < minDistance) {
          minDistance = dist;
          closestCentroid = i;
        }
      }
      
      clusters[closestCentroid].push(pixel);
    }
    
    // Update centroids
    const newCentroids: number[][] = [];
    for (let i = 0; i < k; i++) {
      if (clusters[i].length > 0) {
        const avgR = clusters[i].reduce((sum, pixel) => sum + pixel[0], 0) / clusters[i].length;
        const avgG = clusters[i].reduce((sum, pixel) => sum + pixel[1], 0) / clusters[i].length;
        const avgB = clusters[i].reduce((sum, pixel) => sum + pixel[2], 0) / clusters[i].length;
        newCentroids.push([avgR, avgG, avgB]);
      } else {
        // Keep old centroid if cluster is empty
        newCentroids.push([...centroids[i]]);
      }
    }
    
    // Check for convergence
    let converged = true;
    for (let i = 0; i < k; i++) {
      if (distance(centroids[i], newCentroids[i]) > 1) {
        converged = false;
        break;
      }
    }
    
    centroids = newCentroids;
    if (converged) break;
  }
  
  return centroids;
}

/**
 * Calculate Euclidean distance between two RGB points
 */
function distance(point1: number[], point2: number[]): number {
  const dr = point1[0] - point2[0];
  const dg = point1[1] - point2[1];
  const db = point1[2] - point2[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * Inject color palette into a prompt
 */
export function injectColorPalette(prompt: string, palette: ColorPalette): string {
  // Check if prompt already has color palette
  if (prompt.includes('color palette:')) {
    return prompt;
  }
  
  // Add color palette to the beginning of the prompt
  return `${palette.promptAddition}, ${prompt}`;
}
