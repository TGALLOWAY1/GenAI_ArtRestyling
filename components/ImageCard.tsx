"use client";

import { useState, useCallback } from 'react';
import Image from 'next/image';
import { GalleryItem } from '@/lib/types';
import { mediaUrl, getFilename, getAspectRatio } from '@/lib/media-client';
// import SkeletonImage from './ui/SkeletonImage';

interface ImageCardProps {
  item: GalleryItem;
  layoutMode: 'grid' | 'masonry' | 'justified';
  tileSize?: number;
  onClick?: (item: GalleryItem) => void;
  onError?: (item: GalleryItem, error: Error) => void;
  className?: string;
}

export default function ImageCard({ 
  item, 
  layoutMode, 
  tileSize = 256, 
  onClick, 
  onError,
  className = '' 
}: ImageCardProps) {
  const [imageError, setImageError] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [fallbackError, setFallbackError] = useState(false);

  const handleImageError = useCallback((error: any) => {
    console.log(JSON.stringify({
      span: "client.image",
      event: "loadError",
      src: mediaUrl(item.path),
      phase: "next-image",
      itemId: item.id
    }));
    setImageError(true);
    onError?.(item, new Error(`Failed to load image: ${item.path}`));
  }, [item, onError]);

  const handleImageLoad = useCallback(() => {
    setImageLoaded(true);
  }, []);

  const handleFallbackError = useCallback(() => {
    console.log(JSON.stringify({
      span: "client.image",
      event: "loadError",
      src: mediaUrl(item.path),
      phase: "img-fallback",
      itemId: item.id
    }));
    setFallbackError(true);
  }, [item.path]);

  const handleClick = useCallback(() => {
    onClick?.(item);
  }, [item, onClick]);

  // Calculate display dimensions based on layout mode
  const getDisplayStyle = () => {
    const aspectRatio = item.width / item.height;
    
    switch (layoutMode) {
      case 'grid':
        return {
          width: tileSize,
          height: Math.round(tileSize / aspectRatio),
          objectFit: 'contain' as const
        };
        
      case 'masonry':
        return {
          width: tileSize,
          height: Math.round(tileSize / aspectRatio),
          objectFit: 'contain' as const
        };
        
      case 'justified':
        const targetHeight = tileSize;
        const targetWidth = targetHeight * aspectRatio;
        return {
          width: Math.round(targetWidth),
          height: targetHeight,
          objectFit: 'contain' as const
        };
        
      default:
        return {
          width: tileSize,
          height: Math.round(tileSize / aspectRatio),
          objectFit: 'contain' as const
        };
    }
  };

  const displayStyle = getDisplayStyle();

  // If both Next.js Image and fallback img failed, show placeholder
  if (imageError && fallbackError) {
    return (
      <div 
        className={`relative bg-gray-200 rounded-2xl overflow-hidden border border-gray-300 flex items-center justify-center ${className}`}
        style={displayStyle}
        onClick={handleClick}
      >
        <div 
          className="flex items-center justify-center bg-gray-200 dark:bg-gray-700 text-gray-500 dark:text-gray-400"
          style={{ width: displayStyle.width, height: displayStyle.height }}
        >
          Image failed to load
        </div>
      </div>
    );
  }

  // If Next.js Image failed, try fallback img
  if (imageError && !fallbackError) {
    return (
      <div 
        className={`relative bg-gray-100 rounded-2xl overflow-hidden transition-all duration-200 hover:scale-105 hover:shadow-md border border-gray-200/50 ${className}`}
        style={displayStyle}
        onClick={handleClick}
      >
        <img
          src={mediaUrl(item.path)}
          alt={`${item.type} ${item.id}`}
          style={displayStyle}
          onError={handleFallbackError}
          onLoad={handleImageLoad}
          className="w-full h-full object-contain"
        />
        
        {!imageLoaded && (
          <div className="absolute inset-0 bg-gray-200 animate-pulse flex items-center justify-center">
            <div className="text-gray-400 text-sm">Loading...</div>
          </div>
        )}
      </div>
    );
  }

  // Try Next.js Image first (with fallback to img)
  return (
    <div 
      className={`relative bg-gray-100 rounded-2xl overflow-hidden transition-all duration-200 hover:scale-105 hover:shadow-md border border-gray-200/50 ${className}`}
      style={displayStyle}
      onClick={handleClick}
    >
      <Image
        src={mediaUrl(item.path)}
        alt={`${item.type} ${item.id}`}
        width={displayStyle.width}
        height={displayStyle.height}
        style={{ objectFit: 'contain' }}
        onError={handleImageError}
        onLoad={handleImageLoad}
        sizes={layoutMode === 'grid' ? `${tileSize}px` : '(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw'}
        placeholder="blur"
        blurDataURL="data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAiIGhlaWdodD0iMjAiIHZpZXdCb3g9IjAgMCAyMCAyMCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjIwIiBoZWlnaHQ9IjIwIiBmaWxsPSIjZjBmMGYwIi8+Cjwvc3ZnPgo="
      />
      
      {!imageLoaded && (
        <div className="absolute inset-0 bg-gray-200 animate-pulse flex items-center justify-center">
          <div className="text-gray-400 text-sm">Loading...</div>
        </div>
      )}

      {/* Overlay with image info */}
      <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-end pointer-events-none">
        <div className="absolute bottom-2 left-2 right-2 text-white opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="text-xs font-medium truncate">{getFilename(item.path)}</div>
          <div className="text-xs opacity-80">
            {item.width} × {item.height}
          </div>
          {item.type === 'variation' && item.saved && (
            <div className="text-xs text-green-300">✓ Saved</div>
          )}
        </div>
      </div>
    </div>
  );
}
