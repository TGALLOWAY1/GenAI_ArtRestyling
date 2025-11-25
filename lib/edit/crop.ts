import type { EditParams } from '@/lib/types';

// Aspect ratio presets
export const ASPECT_PRESETS = [
  { label: "Original", value: null },
  { label: "1:1", value: "1:1" },
  { label: "4:5", value: "4:5" },
  { label: "3:2", value: "3:2" },
  { label: "16:9", value: "16:9" },
  { label: "9:16", value: "9:16" },
] as const;

// Parse aspect ratio string to width:height ratio
export function parseAspectRatio(aspect: string | null): number | null {
  if (!aspect) return null;
  
  const [w, h] = aspect.split(':').map(Number);
  if (isNaN(w) || isNaN(h) || h === 0) return null;
  
  return w / h;
}

// Constrain crop rectangle to image bounds
export function constrainCropToImage(
  crop: EditParams['crop'],
  imageWidth: number,
  imageHeight: number
): EditParams['crop'] {
  return {
    x: Math.max(0, Math.min(crop.x, imageWidth - 1)),
    y: Math.max(0, Math.min(crop.y, imageHeight - 1)),
    w: Math.max(1, Math.min(crop.w, imageWidth - crop.x)),
    h: Math.max(1, Math.min(crop.h, imageHeight - crop.y)),
    aspect: crop.aspect
  };
}

// Apply aspect ratio constraint to crop
export function applyCropAspect(
  crop: EditParams['crop'],
  aspect: string | null,
  imageWidth: number,
  imageHeight: number
): EditParams['crop'] {
  if (!aspect) {
    return { ...crop, aspect: null };
  }
  
  const aspectRatio = parseAspectRatio(aspect);
  if (!aspectRatio) {
    return { ...crop, aspect };
  }
  
  const imageAspect = imageWidth / imageHeight;
  let newW = crop.w;
  let newH = crop.h;
  
  if (aspectRatio > imageAspect) {
    // Aspect is wider than image - constrain by width
    newW = crop.w;
    newH = crop.w / aspectRatio;
  } else {
    // Aspect is taller than image - constrain by height
    newH = crop.h;
    newW = crop.h * aspectRatio;
  }
  
  // Center the crop
  const centerX = crop.x + crop.w / 2;
  const centerY = crop.y + crop.h / 2;
  
  return {
    x: centerX - newW / 2,
    y: centerY - newH / 2,
    w: newW,
    h: newH,
    aspect
  };
}

// Get final pixel dimensions after crop
export function getCropPixelDims(crop: EditParams['crop']): { width: number; height: number } {
  return {
    width: Math.round(crop.w),
    height: Math.round(crop.h)
  };
}

// Initialize crop to full image
export function initializeCrop(imageWidth: number, imageHeight: number): EditParams['crop'] {
  return {
    x: 0,
    y: 0,
    w: imageWidth,
    h: imageHeight,
    aspect: null
  };
}

// Check if crop is valid (non-zero dimensions)
export function isValidCrop(crop: EditParams['crop']): boolean {
  return crop.w > 0 && crop.h > 0;
}

// Get crop area percentage of image
export function getCropAreaPercentage(
  crop: EditParams['crop'],
  imageWidth: number,
  imageHeight: number
): number {
  const cropArea = crop.w * crop.h;
  const imageArea = imageWidth * imageHeight;
  return (cropArea / imageArea) * 100;
}

// Snap crop to rule of thirds grid
export function snapToRuleOfThirds(
  crop: EditParams['crop'],
  imageWidth: number,
  imageHeight: number,
  snapThreshold: number = 20
): EditParams['crop'] {
  const thirdW = imageWidth / 3;
  const thirdH = imageHeight / 3;
  
  let newX = crop.x;
  let newY = crop.y;
  
  // Snap X to thirds
  for (let i = 0; i <= 2; i++) {
    const thirdX = i * thirdW;
    if (Math.abs(crop.x - thirdX) < snapThreshold) {
      newX = thirdX;
      break;
    }
  }
  
  // Snap Y to thirds
  for (let i = 0; i <= 2; i++) {
    const thirdY = i * thirdH;
    if (Math.abs(crop.y - thirdY) < snapThreshold) {
      newY = thirdY;
      break;
    }
  }
  
  return {
    ...crop,
    x: newX,
    y: newY
  };
}

// Generate crop handles for UI
export function getCropHandles(crop: EditParams['crop']) {
  const { x, y, w, h } = crop;
  
  return {
    // Corner handles
    topLeft: { x, y },
    topRight: { x: x + w, y },
    bottomLeft: { x, y: y + h },
    bottomRight: { x: x + w, y: y + h },
    
    // Edge handles
    top: { x: x + w / 2, y },
    right: { x: x + w, y: y + h / 2 },
    bottom: { x: x + w / 2, y: y + h },
    left: { x, y: y + h / 2 },
    
    // Center for moving
    center: { x: x + w / 2, y: y + h / 2 }
  };
}

// Check if point is near a crop handle
export function getHandleAtPoint(
  point: { x: number; y: number },
  crop: EditParams['crop'],
  handleSize: number = 8
): string | null {
  const handles = getCropHandles(crop);
  const threshold = handleSize / 2;
  
  for (const [name, handle] of Object.entries(handles)) {
    const distance = Math.sqrt(
      Math.pow(point.x - handle.x, 2) + Math.pow(point.y - handle.y, 2)
    );
    
    if (distance <= threshold) {
      return name;
    }
  }
  
  return null;
}

// Resize crop from a specific handle
export function resizeCropFromHandle(
  crop: EditParams['crop'],
  handle: string,
  newPoint: { x: number; y: number },
  imageWidth: number,
  imageHeight: number,
  maintainAspect: boolean = false
): EditParams['crop'] {
  let newCrop = { ...crop };
  
  switch (handle) {
    case 'topLeft':
      newCrop.x = Math.max(0, newPoint.x);
      newCrop.y = Math.max(0, newPoint.y);
      newCrop.w = crop.x + crop.w - newCrop.x;
      newCrop.h = crop.y + crop.h - newCrop.y;
      break;
      
    case 'topRight':
      newCrop.y = Math.max(0, newPoint.y);
      newCrop.w = Math.max(1, newPoint.x - crop.x);
      newCrop.h = crop.y + crop.h - newCrop.y;
      break;
      
    case 'bottomLeft':
      newCrop.x = Math.max(0, newPoint.x);
      newCrop.w = crop.x + crop.w - newCrop.x;
      newCrop.h = Math.max(1, newPoint.y - crop.y);
      break;
      
    case 'bottomRight':
      newCrop.w = Math.max(1, newPoint.x - crop.x);
      newCrop.h = Math.max(1, newPoint.y - crop.y);
      break;
      
    case 'top':
      newCrop.y = Math.max(0, newPoint.y);
      newCrop.h = crop.y + crop.h - newCrop.y;
      break;
      
    case 'right':
      newCrop.w = Math.max(1, newPoint.x - crop.x);
      break;
      
    case 'bottom':
      newCrop.h = Math.max(1, newPoint.y - crop.y);
      break;
      
    case 'left':
      newCrop.x = Math.max(0, newPoint.x);
      newCrop.w = crop.x + crop.w - newCrop.x;
      break;
  }
  
  // Maintain aspect ratio if requested
  if (maintainAspect && crop.aspect) {
    const aspectRatio = parseAspectRatio(crop.aspect);
    if (aspectRatio) {
      if (newCrop.w / newCrop.h > aspectRatio) {
        newCrop.w = newCrop.h * aspectRatio;
      } else {
        newCrop.h = newCrop.w / aspectRatio;
      }
    }
  }
  
  // Constrain to image bounds
  return constrainCropToImage(newCrop, imageWidth, imageHeight);
}

// Move entire crop rectangle
export function moveCrop(
  crop: EditParams['crop'],
  delta: { x: number; y: number },
  imageWidth: number,
  imageHeight: number
): EditParams['crop'] {
  const newCrop = {
    ...crop,
    x: crop.x + delta.x,
    y: crop.y + delta.y
  };
  
  return constrainCropToImage(newCrop, imageWidth, imageHeight);
}
