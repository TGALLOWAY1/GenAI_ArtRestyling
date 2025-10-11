"use client";

import { useState, useEffect, useRef } from 'react';
import { ImageRec, VariationRec } from '@/lib/types';
import { mediaUrl } from '@/lib/media-client';
import { X, RotateCcw, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface CompareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  original: ImageRec;
  variation: VariationRec;
}

export default function CompareDialog({
  open,
  onOpenChange,
  original,
  variation
}: CompareDialogProps) {
  const [sliderPosition, setSliderPosition] = useState(50); // 0-100
  const [isDragging, setIsDragging] = useState(false);
  const [swapSides, setSwapSides] = useState(false);
  const [zoomMode, setZoomMode] = useState<'contain' | 'cover'>('contain');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLDivElement>(null);

  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setSliderPosition(50);
      setIsDragging(false);
      setSwapSides(false);
      setZoomMode('contain');
      setIsFullscreen(false);
    }
  }, [open]);

  // Handle keyboard navigation
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          setSliderPosition(prev => Math.max(0, prev - 5));
          break;
        case 'ArrowRight':
          e.preventDefault();
          setSliderPosition(prev => Math.min(100, prev + 5));
          break;
        case 's':
          e.preventDefault();
          setSwapSides(prev => !prev);
          break;
        case 'z':
          e.preventDefault();
          setZoomMode(prev => prev === 'contain' ? 'cover' : 'contain');
          break;
        case 'f':
          e.preventDefault();
          setIsFullscreen(prev => !prev);
          break;
        case 'Escape':
          e.preventDefault();
          onOpenChange(false);
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  // Handle mouse drag
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    e.preventDefault();
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Handle touch events for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true);
    e.preventDefault();
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.touches[0].clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPosition(percentage);
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  if (!open) return null;

  const leftImage = swapSides ? variation : original;
  const rightImage = swapSides ? original : variation;
  const leftImageSrc = mediaUrl(leftImage.path, 'full');
  const rightImageSrc = mediaUrl(rightImage.path, 'full');

  return (
    <div 
      className={`fixed inset-0 z-50 bg-black bg-opacity-90 flex items-center justify-center ${
        isFullscreen ? 'p-0' : 'p-4'
      }`}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onOpenChange(false);
        }
      }}
    >
      <div 
        ref={containerRef}
        className={`relative bg-white rounded-lg overflow-hidden ${
          isFullscreen ? 'w-full h-full rounded-none' : 'w-full max-w-6xl h-full max-h-[90vh]'
        }`}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Header */}
        <div className="absolute top-0 left-0 right-0 z-10 bg-black bg-opacity-50 text-white p-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <h3 className="text-lg font-semibold">Compare Images</h3>
            <div className="text-sm opacity-75">
              {swapSides ? 'Variation' : 'Original'} vs {swapSides ? 'Original' : 'Variation'}
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSwapSides(!swapSides)}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded transition-colors"
              title="Swap sides (S)"
            >
              <RotateCcw size={16} />
            </button>
            
            <button
              onClick={() => setZoomMode(zoomMode === 'contain' ? 'cover' : 'contain')}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded transition-colors"
              title={`Zoom: ${zoomMode} (Z)`}
            >
              {zoomMode === 'contain' ? <ZoomIn size={16} /> : <ZoomOut size={16} />}
            </button>
            
            <button
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded transition-colors"
              title="Toggle fullscreen (F)"
            >
              <Maximize2 size={16} />
            </button>
            
            <button
              onClick={() => onOpenChange(false)}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded transition-colors"
              title="Close (Esc)"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Image Container */}
        <div className="relative w-full h-full overflow-hidden">
          {/* Left Image (Original) */}
          <div className="absolute inset-0">
            <img
              src={leftImageSrc}
              alt="Original"
              className={`w-full h-full object-${zoomMode} transition-opacity duration-200`}
              style={{
                clipPath: `polygon(0 0, ${sliderPosition}% 0, ${sliderPosition}% 100%, 0 100%)`
              }}
            />
          </div>

          {/* Right Image (Variation) */}
          <div className="absolute inset-0">
            <img
              src={rightImageSrc}
              alt="Variation"
              className={`w-full h-full object-${zoomMode} transition-opacity duration-200`}
              style={{
                clipPath: `polygon(${sliderPosition}% 0, 100% 0, 100% 100%, ${sliderPosition}% 100%)`
              }}
            />
          </div>

          {/* Slider Handle */}
          <div
            ref={sliderRef}
            className="absolute top-0 bottom-0 w-1 bg-white shadow-lg cursor-ew-resize z-20"
            style={{ left: `${sliderPosition}%`, transform: 'translateX(-50%)' }}
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
          >
            {/* Slider Handle Circle */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center">
              <div className="w-2 h-2 bg-gray-600 rounded-full"></div>
            </div>
          </div>

          {/* Slider Line */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white bg-opacity-50 z-10"
            style={{ left: `${sliderPosition}%` }}
          />
        </div>

        {/* Footer with Instructions */}
        <div className="absolute bottom-0 left-0 right-0 z-10 bg-black bg-opacity-50 text-white p-4">
          <div className="text-sm opacity-75 text-center">
            Drag slider • ← → Arrow keys • S: Swap • Z: Zoom • F: Fullscreen • Esc: Close
          </div>
        </div>
      </div>
    </div>
  );
}
