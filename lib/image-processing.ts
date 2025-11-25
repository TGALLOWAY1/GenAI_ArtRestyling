/**
 * Image processing utilities for edge detection
 * Implements Sobel edge detection algorithm for real-time processing
 */

export interface EdgeDetectionOptions {
  sensitivity: number; // 0-1 range, higher = more sensitive
  noiseThreshold: number; // 0-1 range, higher = filters more noise
  maxWidth?: number;   // Max width for processing (performance optimization)
}

export interface ProcessedImageData {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Apply clean edge detection focused on smooth, continuous lines
 * @param imageData - ImageData from canvas context
 * @param sensitivity - Edge detection sensitivity (0-1)
 * @param noiseThreshold - Noise filtering threshold (0-1)
 * @returns Processed ImageData with edge detection applied
 */
export function applySobelEdgeDetection(
  imageData: ImageData, 
  sensitivity: number,
  noiseThreshold: number = 0.5
): ImageData {
  console.log('Edge detection called with:', { sensitivity, noiseThreshold });
  const { data, width, height } = imageData;
  const outputData = new Uint8ClampedArray(data.length);
  
  // First pass: Apply light Gaussian blur to reduce noise while preserving main edges
  const blurredData = applyGaussianBlur(imageData, 1.0);
  
  // Sobel kernels
  const sobelX = [
    [-1, 0, 1],
    [-2, 0, 2],
    [-1, 0, 1]
  ];
  
  const sobelY = [
    [-1, -2, -1],
    [0, 0, 0],
    [1, 2, 1]
  ];
  
  // Calculate threshold based on sensitivity
  // Lower sensitivity = higher threshold = only strong, continuous edges
  const baseThreshold = 80 + (sensitivity * 120); // Range: 80-200
  const threshold = baseThreshold;
  
  // First pass: Calculate gradients and apply initial thresholding
  const edgeData = new Uint8ClampedArray(data.length);
  
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      
      // Calculate Sobel gradients
      let gx = 0, gy = 0;
      
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const neighborIdx = ((y + ky) * width + (x + kx)) * 4;
          const gray = getGrayscaleValue(blurredData[neighborIdx], blurredData[neighborIdx + 1], blurredData[neighborIdx + 2]);
          
          gx += gray * sobelX[ky + 1][kx + 1];
          gy += gray * sobelY[ky + 1][kx + 1];
        }
      }
      
      // Calculate gradient magnitude
      const magnitude = Math.sqrt(gx * gx + gy * gy);
      
      // Apply threshold - keep it simple for smooth lines
      const edgeValue = magnitude > threshold ? 0 : 255; // Black edges, white background
      
      // Store in edge data
      edgeData[idx] = edgeValue;     // R
      edgeData[idx + 1] = edgeValue; // G
      edgeData[idx + 2] = edgeValue; // B
      edgeData[idx + 3] = 255;       // A (opaque)
    }
  }
  
  // Second pass: Apply simple noise filtering using morphological operations
  const noiseFilterRadius = Math.floor(noiseThreshold * 3) + 1; // Range: 1-4 pixels
  
  // Copy edge data to output first
  for (let i = 0; i < data.length; i++) {
    outputData[i] = edgeData[i];
  }
  
  // Apply simple noise removal: remove isolated edge pixels
  for (let y = noiseFilterRadius; y < height - noiseFilterRadius; y++) {
    for (let x = noiseFilterRadius; x < width - noiseFilterRadius; x++) {
      const idx = (y * width + x) * 4;
      
      // If this pixel is an edge (black), check its neighborhood
      if (edgeData[idx] === 0) {
        let neighborCount = 0;
        
        // Count edge neighbors in a small radius
        for (let dy = -noiseFilterRadius; dy <= noiseFilterRadius; dy++) {
          for (let dx = -noiseFilterRadius; dx <= noiseFilterRadius; dx++) {
            if (dx === 0 && dy === 0) continue; // Skip center pixel
            
            const neighborIdx = ((y + dy) * width + (x + dx)) * 4;
            if (edgeData[neighborIdx] === 0) {
              neighborCount++;
            }
          }
        }
        
        // If too few neighbors, remove this edge pixel (make it white)
        const minNeighbors = Math.floor(noiseThreshold * 4) + 1; // Range: 1-5 neighbors
        if (neighborCount < minNeighbors) {
          outputData[idx] = 255;     // R
          outputData[idx + 1] = 255; // G
          outputData[idx + 2] = 255; // B
          outputData[idx + 3] = 255; // A
        }
      }
    }
  }
  
  // Handle borders
  for (let i = 0; i < data.length; i += 4) {
    const y = Math.floor(i / 4 / width);
    const x = Math.floor(i / 4 % width);
    
    if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
      outputData[i] = 255;     // R
      outputData[i + 1] = 255; // G
      outputData[i + 2] = 255; // B
      outputData[i + 3] = 255; // A
    }
  }
  
  return new ImageData(outputData, width, height);
}

/**
 * Apply light Gaussian blur to reduce noise while preserving main edges
 */
function applyGaussianBlur(imageData: ImageData, radius: number): Uint8ClampedArray {
  const { data, width, height } = imageData;
  const outputData = new Uint8ClampedArray(data.length);
  
  // Light Gaussian kernel (3x3) - less aggressive than before
  const kernel = [
    [1, 1, 1],
    [1, 2, 1],
    [1, 1, 1]
  ];
  const kernelSum = 10;
  
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = (y * width + x) * 4;
      
      let r = 0, g = 0, b = 0;
      
      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const neighborIdx = ((y + ky) * width + (x + kx)) * 4;
          const weight = kernel[ky + 1][kx + 1];
          
          r += data[neighborIdx] * weight;
          g += data[neighborIdx + 1] * weight;
          b += data[neighborIdx + 2] * weight;
        }
      }
      
      outputData[idx] = r / kernelSum;
      outputData[idx + 1] = g / kernelSum;
      outputData[idx + 2] = b / kernelSum;
      outputData[idx + 3] = data[idx + 3]; // Alpha unchanged
    }
  }
  
  // Copy borders
  for (let i = 0; i < data.length; i += 4) {
    const y = Math.floor(i / 4 / width);
    const x = Math.floor(i / 4 % width);
    
    if (x === 0 || x === width - 1 || y === 0 || y === height - 1) {
      outputData[i] = data[i];
      outputData[i + 1] = data[i + 1];
      outputData[i + 2] = data[i + 2];
      outputData[i + 3] = data[i + 3];
    }
  }
  
  return outputData;
}

/**
 * Convert RGB values to grayscale using luminance formula
 */
function getGrayscaleValue(r: number, g: number, b: number): number {
  return Math.round(0.299 * r + 0.587 * g + 0.114 * b);
}


/**
 * Process image with edge detection
 * @param imageElement - HTMLImageElement to process
 * @param options - Edge detection options
 * @returns Promise with processed image data URL
 */
export async function processImageWithEdgeDetection(
  imageElement: HTMLImageElement,
  options: EdgeDetectionOptions
): Promise<ProcessedImageData> {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      throw new Error('Could not get canvas context');
    }
    
    // Calculate dimensions (scale down if too large for performance)
    let { width, height } = imageElement;
    const maxWidth = options.maxWidth || 1024;
    
    if (width > maxWidth) {
      height = (height * maxWidth) / width;
      width = maxWidth;
    }
    
    canvas.width = width;
    canvas.height = height;
    
    console.log(`Processing image: ${width}x${height}, sensitivity: ${options.sensitivity}`);
    
    // Draw image to canvas
    ctx.drawImage(imageElement, 0, 0, width, height);
    
    // Get image data
    const imageData = ctx.getImageData(0, 0, width, height);
    
    // Apply edge detection
    const processedData = applySobelEdgeDetection(imageData, options.sensitivity, options.noiseThreshold);
    
    // Put processed data back to canvas
    ctx.putImageData(processedData, 0, 0);
    
    // Convert to data URL
    const dataUrl = canvas.toDataURL('image/png');
    
    console.log('Edge detection completed successfully');
    
    resolve({
      dataUrl,
      width,
      height
    });
  });
}

/**
 * Debounce function for performance optimization
 */
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout;
  
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/**
 * Check if image is loaded and ready for processing
 */
export function isImageLoaded(image: HTMLImageElement): boolean {
  return image.complete && image.naturalWidth > 0;
}
