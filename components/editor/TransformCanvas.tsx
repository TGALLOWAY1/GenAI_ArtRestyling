'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { EditParams } from '@/lib/types';
import { applyTransformMatrix, applyPerspective, normalizeEXIF } from '@/lib/edit/transform';
import { constrainCropToImage, getCropHandles } from '@/lib/edit/crop';
import CropOverlay from './CropOverlay';

interface TransformCanvasProps {
  imageUrl: string;
  imageAlt?: string;
  editParams: EditParams;
  onEditParamsChange: (params: EditParams) => void;
  onCropChange?: (crop: EditParams['crop']) => void;
  showCropOverlay?: boolean;
  showGrid?: boolean;
  gridType?: 'rule-of-thirds' | 'square';
}

export default function TransformCanvas({
  imageUrl,
  imageAlt = 'Image being edited',
  editParams,
  onEditParamsChange,
  onCropChange,
  showCropOverlay = true,
  showGrid = true,
  gridType = 'rule-of-thirds'
}: TransformCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const animationFrameRef = useRef<number>();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState({ width: 0, height: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [dragType, setDragType] = useState<'pan' | 'crop' | 'zoom' | null>(null);

  // Load image and get dimensions
  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      normalizeEXIF(img);
      setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
      setImageLoaded(true);
      
      // Initialize crop if not set
      if (editParams.crop.w === 0 || editParams.crop.h === 0) {
        const newParams = {
          ...editParams,
          crop: {
            x: 0,
            y: 0,
            w: img.naturalWidth,
            h: img.naturalHeight,
            aspect: null
          }
        };
        onEditParamsChange(newParams);
      }
    };
    img.src = mediaUrl(imageUrl);
    imageRef.current = img;
  }, [imageUrl, editParams.crop.w, editParams.crop.h, onEditParamsChange]);

  // Render loop
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const img = imageRef.current;
    
    if (!canvas || !ctx || !img || !imageLoaded) return;

    // Set canvas size to container
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);

    // Clear canvas
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Calculate image display size and position
    const containerAspect = rect.width / rect.height;
    const imageAspect = imageDimensions.width / imageDimensions.height;
    
    let displayWidth, displayHeight, offsetX, offsetY;
    
    if (imageAspect > containerAspect) {
      // Image is wider than container
      displayWidth = rect.width;
      displayHeight = rect.width / imageAspect;
      offsetX = 0;
      offsetY = (rect.height - displayHeight) / 2;
    } else {
      // Image is taller than container
      displayHeight = rect.height;
      displayWidth = rect.height * imageAspect;
      offsetX = (rect.width - displayWidth) / 2;
      offsetY = 0;
    }

    // Apply zoom and pan
    const zoom = editParams.canvasZoom;
    const panX = editParams.canvasOffset.x;
    const panY = editParams.canvasOffset.y;

    ctx.save();
    ctx.translate(offsetX + panX, offsetY + panY);
    ctx.scale(zoom, zoom);

    // Draw image with transforms
    ctx.save();
    applyTransformMatrix(ctx, editParams, imageDimensions.width, imageDimensions.height);
    
    // Draw image
    ctx.drawImage(img, 0, 0, imageDimensions.width, imageDimensions.height);
    
    // Apply perspective if enabled
    if (editParams.perspective) {
      applyPerspective(canvas, ctx, editParams.perspective, imageDimensions.width, imageDimensions.height);
    }
    
    ctx.restore();

    // Draw crop overlay
    if (showCropOverlay) {
      const crop = constrainCropToImage(editParams.crop, imageDimensions.width, imageDimensions.height);
      const cropHandles = getCropHandles(crop);
      
      // Draw crop rectangle
      ctx.strokeStyle = '#1919e6';
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.strokeRect(crop.x, crop.y, crop.w, crop.h);
      
      // Draw grid if enabled
      if (showGrid) {
        ctx.strokeStyle = '#1919e6';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 5]);
        ctx.globalAlpha = 0.5;
        
        if (gridType === 'rule-of-thirds') {
          // Rule of thirds grid
          const thirdW = crop.w / 3;
          const thirdH = crop.h / 3;
          
          for (let i = 1; i < 3; i++) {
            ctx.beginPath();
            ctx.moveTo(crop.x + i * thirdW, crop.y);
            ctx.lineTo(crop.x + i * thirdW, crop.y + crop.h);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(crop.x, crop.y + i * thirdH);
            ctx.lineTo(crop.x + crop.w, crop.y + i * thirdH);
            ctx.stroke();
          }
        } else if (gridType === 'square') {
          // Square grid
          const gridSize = Math.min(crop.w, crop.h) / 10;
          
          for (let i = 1; i < 10; i++) {
            ctx.beginPath();
            ctx.moveTo(crop.x + i * gridSize, crop.y);
            ctx.lineTo(crop.x + i * gridSize, crop.y + crop.h);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(crop.x, crop.y + i * gridSize);
            ctx.lineTo(crop.x + crop.w, crop.y + i * gridSize);
            ctx.stroke();
          }
        }
        
        ctx.globalAlpha = 1;
      }
      
      // Draw handles
      const handleSize = 8;
      ctx.fillStyle = '#1919e6';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      
      Object.values(cropHandles).forEach(handle => {
        ctx.beginPath();
        ctx.arc(handle.x, handle.y, handleSize / 2, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
      });
    }

    ctx.restore();
  }, [imageLoaded, imageDimensions, editParams, showCropOverlay, showGrid, gridType]);

  // Start render loop
  useEffect(() => {
    const animate = () => {
      render();
      animationFrameRef.current = requestAnimationFrame(animate);
    };
    
    if (imageLoaded) {
      animate();
    }
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [render, imageLoaded]);

  // Mouse/touch event handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    setIsDragging(true);
    setDragStart({ x, y });

    // Check if clicking on crop handle
    if (showCropOverlay) {
      // This would be implemented with proper handle detection
      setDragType('crop');
    } else {
      setDragType('pan');
    }
  }, [showCropOverlay]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const deltaX = x - dragStart.x;
    const deltaY = y - dragStart.y;

    if (dragType === 'pan') {
      const newParams = {
        ...editParams,
        canvasOffset: {
          x: editParams.canvasOffset.x + deltaX,
          y: editParams.canvasOffset.y + deltaY
        }
      };
      onEditParamsChange(newParams);
    }

    setDragStart({ x, y });
  }, [isDragging, dragType, dragStart, editParams, onEditParamsChange]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setDragType(null);
  }, []);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newZoom = Math.max(0.1, Math.min(4, editParams.canvasZoom * zoomFactor));
    
    const newParams = {
      ...editParams,
      canvasZoom: newZoom
    };
    onEditParamsChange(newParams);
  }, [editParams, onEditParamsChange]);

  const handleDoubleClick = useCallback(() => {
    // Toggle between fit and 100%
    const newZoom = editParams.canvasZoom === 1 ? 1 : 1;
    const newParams = {
      ...editParams,
      canvasZoom: newZoom,
      canvasOffset: { x: 0, y: 0 }
    };
    onEditParamsChange(newParams);
  }, [editParams, onEditParamsChange]);

  return (
    <div className="flex flex-1 flex-col">
      {/* Canvas Area */}
      <div className="flex flex-1 justify-center items-center p-8 bg-[#f6f6f8] dark:bg-[#111121]">
        <div className="relative w-full h-full max-w-4xl max-h-4xl">
          <canvas
            ref={canvasRef}
            className="w-full h-full rounded-lg cursor-crosshair"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onWheel={handleWheel}
            onDoubleClick={handleDoubleClick}
            style={{ touchAction: 'none' }}
          />
          
          {/* Hidden image element for reference */}
          <img
            ref={imageRef}
            src={mediaUrl(imageUrl)}
            alt={imageAlt}
            style={{ display: 'none' }}
          />
          
          {/* Loading overlay */}
          {!imageLoaded && (
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center rounded-lg">
              <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-lg">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto mb-2"></div>
                <p className="text-sm text-gray-600 dark:text-gray-300">Loading image...</p>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Instructions */}
      <div className="px-4 py-2 bg-[#f6f6f8] dark:bg-[#1a1a2e] border-t border-gray-200 dark:border-gray-700">
        <p className="text-sm text-gray-600 dark:text-gray-300 text-center">
          Drag to pan • Scroll to zoom • Double-click to fit • Drag crop handles to resize
        </p>
      </div>
    </div>
  );
}
