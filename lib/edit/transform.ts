import type { EditParams } from '@/lib/types';

// Default EditParams with all zeros/false values
export function createDefaultEditParams(): EditParams {
  return {
    rotateDeg: 0,
    skewXDeg: 0,
    skewYDeg: 0,
    perspective: null,
    crop: { x: 0, y: 0, w: 0, h: 0, aspect: null },
    canvasZoom: 1,
    canvasOffset: { x: 0, y: 0 },
    flipH: false,
    flipV: false,
  };
}

// Apply transform matrix to canvas context
export function applyTransformMatrix(
  ctx: CanvasRenderingContext2D,
  params: EditParams,
  imageWidth: number,
  imageHeight: number
): void {
  ctx.save();
  
  // Center the image for rotation
  const centerX = imageWidth / 2;
  const centerY = imageHeight / 2;
  
  // Move to center
  ctx.translate(centerX, centerY);
  
  // Apply rotation
  if (params.rotateDeg !== 0) {
    ctx.rotate((params.rotateDeg * Math.PI) / 180);
  }
  
  // Apply skew
  if (params.skewXDeg !== 0 || params.skewYDeg !== 0) {
    const skewX = Math.tan((params.skewXDeg * Math.PI) / 180);
    const skewY = Math.tan((params.skewYDeg * Math.PI) / 180);
    ctx.transform(1, skewY, skewX, 1, 0, 0);
  }
  
  // Apply flip
  if (params.flipH) {
    ctx.scale(-1, 1);
  }
  if (params.flipV) {
    ctx.scale(1, -1);
  }
  
  // Move back from center
  ctx.translate(-centerX, -centerY);
}

// Apply crop to image data
export function applyCrop(
  imageData: ImageData,
  crop: EditParams['crop']
): ImageData {
  const { x, y, w, h } = crop;
  
  // Clamp crop bounds to image dimensions
  const clampedX = Math.max(0, Math.min(x, imageData.width));
  const clampedY = Math.max(0, Math.min(y, imageData.height));
  const clampedW = Math.max(1, Math.min(w, imageData.width - clampedX));
  const clampedH = Math.max(1, Math.min(h, imageData.height - clampedY));
  
  // Create new ImageData for cropped region
  const croppedData = new ImageData(clampedW, clampedH);
  
  // Copy pixel data
  for (let row = 0; row < clampedH; row++) {
    for (let col = 0; col < clampedW; col++) {
      const srcIndex = ((clampedY + row) * imageData.width + (clampedX + col)) * 4;
      const dstIndex = (row * clampedW + col) * 4;
      
      croppedData.data[dstIndex] = imageData.data[srcIndex];     // R
      croppedData.data[dstIndex + 1] = imageData.data[srcIndex + 1]; // G
      croppedData.data[dstIndex + 2] = imageData.data[srcIndex + 2]; // B
      croppedData.data[dstIndex + 3] = imageData.data[srcIndex + 3]; // A
    }
  }
  
  return croppedData;
}

// Apply perspective warp using mesh-based approximation
export function applyPerspective(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  perspective: NonNullable<EditParams['perspective']>,
  imageWidth: number,
  imageHeight: number
): void {
  const meshSize = 32; // 32x32 mesh for smooth approximation
  const meshWidth = meshSize;
  const meshHeight = meshSize;
  
  // Create mesh vertices
  const vertices: number[][] = [];
  for (let y = 0; y <= meshHeight; y++) {
    for (let x = 0; x <= meshWidth; x++) {
      const u = x / meshWidth;
      const v = y / meshHeight;
      
      // Bilinear interpolation between perspective corners
      const topLeft = perspective.tl;
      const topRight = perspective.tr;
      const bottomRight = perspective.br;
      const bottomLeft = perspective.bl;
      
      const top = [
        topLeft[0] + u * (topRight[0] - topLeft[0]),
        topLeft[1] + u * (topRight[1] - topLeft[1])
      ];
      const bottom = [
        bottomLeft[0] + u * (bottomRight[0] - bottomLeft[0]),
        bottomLeft[1] + u * (bottomRight[1] - bottomLeft[1])
      ];
      
      const vertex = [
        top[0] + v * (bottom[0] - top[0]),
        top[1] + v * (bottom[1] - top[1])
      ];
      
      vertices.push(vertex);
    }
  }
  
  // Draw mesh triangles
  ctx.beginPath();
  for (let y = 0; y < meshHeight; y++) {
    for (let x = 0; x < meshWidth; x++) {
      const i = y * (meshWidth + 1) + x;
      const topLeft = vertices[i];
      const topRight = vertices[i + 1];
      const bottomLeft = vertices[i + meshWidth + 1];
      const bottomRight = vertices[i + meshWidth + 2];
      
      // Draw two triangles per quad
      ctx.moveTo(topLeft[0], topLeft[1]);
      ctx.lineTo(topRight[0], topRight[1]);
      ctx.lineTo(bottomLeft[0], bottomLeft[1]);
      ctx.closePath();
      
      ctx.moveTo(topRight[0], topRight[1]);
      ctx.lineTo(bottomRight[0], bottomRight[1]);
      ctx.lineTo(bottomLeft[0], bottomLeft[1]);
      ctx.closePath();
    }
  }
}

// Normalize EXIF orientation to display upright
export function normalizeEXIF(image: HTMLImageElement): void {
  // This is a placeholder - EXIF orientation handling would require
  // reading EXIF data and applying appropriate transforms
  // For now, we assume images are already oriented correctly
}

// Check if transform params have any non-zero values
export function hasTransformChanges(params: EditParams): boolean {
  return (
    params.rotateDeg !== 0 ||
    params.skewXDeg !== 0 ||
    params.skewYDeg !== 0 ||
    params.perspective !== null ||
    params.flipH ||
    params.flipV ||
    params.crop.x !== 0 ||
    params.crop.y !== 0 ||
    params.crop.w !== 0 ||
    params.crop.h !== 0
  );
}

// Check if transform requires client-side rendering (skew/perspective)
export function requiresClientRendering(params: EditParams): boolean {
  return (
    params.skewXDeg !== 0 ||
    params.skewYDeg !== 0 ||
    params.perspective !== null
  );
}

// Get simple operations that can be handled by Sharp
export function getSimpleOps(params: EditParams) {
  return {
    rotateDeg: params.rotateDeg,
    flipH: params.flipH,
    flipV: params.flipV,
    crop: params.crop
  };
}

// Soft snap rotation to 0° within ±0.2°
export function applySoftSnap(rotateDeg: number): number {
  const snapThreshold = 0.2;
  if (Math.abs(rotateDeg) <= snapThreshold) {
    return 0;
  }
  return rotateDeg;
}

// Clamp rotation to valid range
export function clampRotation(rotateDeg: number): number {
  return Math.max(-45, Math.min(45, rotateDeg));
}

// Clamp skew to valid range
export function clampSkew(skewDeg: number): number {
  return Math.max(-20, Math.min(20, skewDeg));
}
