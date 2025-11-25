'use client';

import Image from 'next/image';
import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { mediaUrl } from '@/lib/media';
import { processImageWithEdgeDetection, debounce, isImageLoaded } from '@/lib/image-processing';

interface EditorCanvasProps {
  imageUrl: string;
  imageAlt?: string;
  selectedTool?: string;
  threshold?: number; // 0-1 range for edge detection sensitivity
  noiseThreshold?: number; // 0-1 range for noise filtering
  onImageChange?: (imageData: string) => void;
}

export default function EditorCanvas({
  imageUrl,
  imageAlt = 'Image being edited',
  selectedTool = 'edge-detection',
  threshold = 0.5, // Default to 50% sensitivity
  noiseThreshold = 0.5, // Default to 50% noise filtering
  onImageChange
}: EditorCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [showOriginal, setShowOriginal] = useState(true);
  const [processedImageUrl, setProcessedImageUrl] = useState<string>('');

  const handleCanvasClick = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (selectedTool === 'crop') {
      // Implement crop selection logic
      console.log('Crop tool selected');
    }
  }, [selectedTool]);

  // Debounced edge detection processing
  const debouncedEdgeDetection = useMemo(
    () => debounce(async (imageElement: HTMLImageElement, sensitivity: number, noiseThresh: number) => {
      if (!isImageLoaded(imageElement)) return;
      
      setIsEditing(true);
      try {
        const result = await processImageWithEdgeDetection(imageElement, {
          sensitivity,
          noiseThreshold: noiseThresh,
          maxWidth: 1024
        });
        setProcessedImageUrl(result.dataUrl);
        onImageChange?.(result.dataUrl);
      } catch (error) {
        console.error('Edge detection failed:', error);
      } finally {
        setIsEditing(false);
      }
    }, 150),
    [onImageChange]
  );

  const applyEdgeDetection = useCallback(async () => {
    if (!imageRef.current || selectedTool !== 'edge-detection') return;
    
    console.log('Applying edge detection with:', { threshold, noiseThreshold });
    await debouncedEdgeDetection(imageRef.current, threshold, noiseThreshold);
  }, [threshold, noiseThreshold, selectedTool, debouncedEdgeDetection]);

  const applyRotation = useCallback((degrees: number) => {
    // This would implement actual rotation
    console.log('Rotating image by', degrees, 'degrees');
  }, []);

  // Apply effects based on selected tool
  useEffect(() => {
    if (selectedTool === 'edge-detection') {
      applyEdgeDetection();
    }
  }, [selectedTool, threshold, noiseThreshold, applyEdgeDetection]);

  // Reset processed image when switching away from edge detection
  useEffect(() => {
    if (selectedTool !== 'edge-detection') {
      setProcessedImageUrl('');
      setShowOriginal(true);
    }
  }, [selectedTool]);

  const toggleView = useCallback(() => {
    setShowOriginal(!showOriginal);
  }, [showOriginal]);

  return (
    <div className="flex flex-1 flex-col">
      {/* Canvas Area */}
      <div 
        className="flex flex-1 justify-center items-center p-8 bg-[#f6f6f8] dark:bg-[#111121] cursor-crosshair"
        onClick={handleCanvasClick}
      >
        <div className="relative w-full h-full max-w-4xl max-h-4xl">
          {/* Hidden image element for processing */}
          <img
            ref={imageRef}
            src={mediaUrl(imageUrl)}
            alt={imageAlt}
            style={{ display: 'none' }}
            onLoad={() => {
              if (selectedTool === 'edge-detection') {
                applyEdgeDetection();
              }
            }}
          />
          
          {/* Display image */}
          <Image
            src={showOriginal || !processedImageUrl ? mediaUrl(imageUrl) : processedImageUrl}
            alt={imageAlt}
            fill
            className="object-contain rounded-lg"
            unoptimized
          />
          
          {/* Toggle button for edge detection */}
          {selectedTool === 'edge-detection' && processedImageUrl && (
            <div className="absolute top-4 right-4">
              <button
                onClick={toggleView}
                className="bg-white dark:bg-gray-800 text-gray-800 dark:text-white px-3 py-2 rounded-lg shadow-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-sm font-medium"
              >
                {showOriginal ? 'Show Edges' : 'Show Original'}
              </button>
            </div>
          )}
          
          {/* Overlay for crop tool */}
          {selectedTool === 'crop' && (
            <div className="absolute inset-0 border-2 border-dashed border-primary bg-primary/10 rounded-lg">
              <div className="absolute top-2 left-2 text-primary dark:text-primary-dark text-sm font-medium">
                Click and drag to select crop area
              </div>
            </div>
          )}
          
          {/* Loading overlay */}
          {isEditing && (
            <div className="absolute inset-0 bg-black/20 flex items-center justify-center rounded-lg">
              <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-lg">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mx-auto mb-2"></div>
                <p className="text-sm text-gray-600 dark:text-gray-300">Processing...</p>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Tool-specific instructions */}
      {selectedTool && (
        <div className="px-4 py-2 bg-[#f6f6f8] dark:bg-[#1a1a2e] border-t border-gray-200 dark:border-gray-700">
          <p className="text-sm text-gray-600 dark:text-gray-300 text-center">
            {selectedTool === 'crop' && 'Click and drag to select the area you want to crop'}
            {selectedTool === 'rotate' && 'Use the rotation buttons in the options panel'}
            {selectedTool === 'tilt-skew' && 'Adjust tilt and skew parameters in the options panel'}
            {selectedTool === 'color-palette' && 'Click on colors in the palette to apply them'}
            {selectedTool === 'edge-detection' && 'Adjust the sensitivity slider to control edge detection. Lower values show main outlines only, higher values include fine details.'}
          </p>
        </div>
      )}
    </div>
  );
}
