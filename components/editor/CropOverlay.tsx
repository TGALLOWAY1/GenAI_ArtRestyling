'use client';

import { useState, useCallback } from 'react';
import type { EditParams } from '@/lib/types';
import { getCropHandles, getHandleAtPoint, resizeCropFromHandle, moveCrop } from '@/lib/edit/crop';

interface CropOverlayProps {
  crop: EditParams['crop'];
  imageWidth: number;
  imageHeight: number;
  onCropChange: (crop: EditParams['crop']) => void;
  showGrid?: boolean;
  gridType?: 'rule-of-thirds' | 'square';
  isDragging?: boolean;
  maintainAspect?: boolean;
}

export default function CropOverlay({
  crop,
  imageWidth,
  imageHeight,
  onCropChange,
  showGrid = true,
  gridType = 'rule-of-thirds',
  isDragging = false,
  maintainAspect = false
}: CropOverlayProps) {
  const [dragState, setDragState] = useState<{
    isDragging: boolean;
    handle: string | null;
    startPoint: { x: number; y: number };
    startCrop: EditParams['crop'];
  } | null>(null);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const handle = getHandleAtPoint({ x, y }, crop);
    
    setDragState({
      isDragging: true,
      handle: handle || 'center',
      startPoint: { x, y },
      startCrop: { ...crop }
    });
  }, [crop]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!dragState?.isDragging) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    let newCrop: EditParams['crop'];

    if (dragState.handle === 'center') {
      // Move entire crop
      const deltaX = x - dragState.startPoint.x;
      const deltaY = y - dragState.startPoint.y;
      newCrop = moveCrop(dragState.startCrop, { x: deltaX, y: deltaY }, imageWidth, imageHeight);
    } else {
      // Resize from handle
      newCrop = resizeCropFromHandle(
        dragState.startCrop,
        dragState.handle,
        { x, y },
        imageWidth,
        imageHeight,
        maintainAspect
      );
    }

    onCropChange(newCrop);
  }, [dragState, imageWidth, imageHeight, onCropChange, maintainAspect]);

  const handleMouseUp = useCallback(() => {
    setDragState(null);
  }, []);

  const handles = getCropHandles(crop);

  return (
    <div
      className="absolute inset-0 cursor-crosshair"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      style={{ opacity: isDragging ? 0.3 : 1 }}
    >
      {/* Crop rectangle outline */}
      <div
        className="absolute border-2 border-primary bg-primary/5"
        style={{
          left: crop.x,
          top: crop.y,
          width: crop.w,
          height: crop.h,
          borderRadius: '4px'
        }}
      />

      {/* Grid lines */}
      {showGrid && (
        <div className="absolute inset-0 pointer-events-none">
          {gridType === 'rule-of-thirds' && (
            <>
              {/* Vertical lines */}
              <div
                className="absolute top-0 bottom-0 w-px bg-primary/50"
                style={{ left: crop.x + crop.w / 3 }}
              />
              <div
                className="absolute top-0 bottom-0 w-px bg-primary/50"
                style={{ left: crop.x + (crop.w * 2) / 3 }}
              />
              {/* Horizontal lines */}
              <div
                className="absolute left-0 right-0 h-px bg-primary/50"
                style={{ top: crop.y + crop.h / 3 }}
              />
              <div
                className="absolute left-0 right-0 h-px bg-primary/50"
                style={{ top: crop.y + (crop.h * 2) / 3 }}
              />
            </>
          )}
          
          {gridType === 'square' && (
            <>
              {/* Square grid */}
              {Array.from({ length: 9 }, (_, i) => {
                const size = Math.min(crop.w, crop.h) / 10;
                const x = crop.x + (i % 10) * size;
                const y = crop.y + Math.floor(i / 10) * size;
                
                return (
                  <div
                    key={i}
                    className="absolute w-px h-px bg-primary/30"
                    style={{ left: x, top: y }}
                  />
                );
              })}
            </>
          )}
        </div>
      )}

      {/* Corner handles */}
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-nw-resize"
        style={{ left: handles.topLeft.x - 4, top: handles.topLeft.y - 4 }}
      />
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-ne-resize"
        style={{ left: handles.topRight.x - 4, top: handles.topRight.y - 4 }}
      />
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-sw-resize"
        style={{ left: handles.bottomLeft.x - 4, top: handles.bottomLeft.y - 4 }}
      />
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-se-resize"
        style={{ left: handles.bottomRight.x - 4, top: handles.bottomRight.y - 4 }}
      />

      {/* Edge handles */}
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-n-resize"
        style={{ left: handles.top.x - 4, top: handles.top.y - 4 }}
      />
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-e-resize"
        style={{ left: handles.right.x - 4, top: handles.right.y - 4 }}
      />
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-s-resize"
        style={{ left: handles.bottom.x - 4, top: handles.bottom.y - 4 }}
      />
      <div
        className="absolute w-2 h-2 bg-primary border border-white rounded-full cursor-w-resize"
        style={{ left: handles.left.x - 4, top: handles.left.y - 4 }}
      />

      {/* Center handle for moving */}
      <div
        className="absolute w-3 h-3 bg-primary/50 border border-white rounded-full cursor-move"
        style={{ left: handles.center.x - 6, top: handles.center.y - 6 }}
      />

      {/* Aspect ratio indicator */}
      {crop.aspect && (
        <div
          className="absolute top-2 left-2 bg-primary text-white text-xs px-2 py-1 rounded"
        >
          {crop.aspect}
        </div>
      )}

      {/* Dimensions display */}
      <div
        className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded"
      >
        {Math.round(crop.w)} × {Math.round(crop.h)}
      </div>
    </div>
  );
}
