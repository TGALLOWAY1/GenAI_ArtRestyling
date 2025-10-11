"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import { ImageRec } from '@/lib/types';
import { mediaUrl, getAspectRatio } from '@/lib/media-client';

interface LabGalleryProps {
  images: ImageRec[];
  selectedId: string | null;
  onSelect: (image: ImageRec) => void;
}

export default function LabGallery({ images, selectedId, onSelect }: LabGalleryProps) {
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());

  const handleImageError = (imageId: string) => {
    setImageErrors(prev => new Set(prev).add(imageId));
  };

  const handleImageLoad = (imageId: string) => {
    setImageErrors(prev => {
      const newSet = new Set(prev);
      newSet.delete(imageId);
      return newSet;
    });
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <h2 className="text-xl font-semibold text-gray-900 mb-4">Gallery</h2>
      
      {images.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p>No images found</p>
          <p className="text-sm">Add images to the IMAGES/ directory</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {images.map((image) => {
            const isSelected = selectedId === image.id;
            const hasError = imageErrors.has(image.id);
            const aspectRatio = getAspectRatio(image.width, image.height);
            
            return (
              <div
                key={image.id}
                className={`border rounded-lg p-3 cursor-pointer transition-all ${
                  isSelected 
                    ? 'ring-2 ring-blue-500 border-blue-300 bg-blue-50' 
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                }`}
                onClick={() => onSelect(image)}
              >
                <div className="relative">
                  <div className={`${aspectRatio} bg-gray-200 rounded-lg overflow-hidden`}>
                    {hasError ? (
                      <div className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-400 text-xs">
                        <div className="text-center">
                          <div className="mb-1">⚠️</div>
                          <div>Load Error</div>
                          <div className="text-xs opacity-75 mt-1 truncate px-2">
                            {image.path.split('/').pop()}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <Image
                        src={mediaUrl(image.path)}
                        alt={`Image ${image.id}`}
                        fill
                        className="object-cover"
                        onError={() => handleImageError(image.id)}
                        onLoad={() => handleImageLoad(image.id)}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                    )}
                  </div>
                  
                  {isSelected && (
                    <div className="absolute inset-0 bg-blue-500 bg-opacity-20 flex items-center justify-center rounded-lg">
                      <div className="bg-blue-500 text-white text-xs px-2 py-1 rounded">
                        Selected
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="mt-2 text-xs text-gray-600">
                  <div className="font-medium truncate">{image.path.split('/').pop()}</div>
                  <div className="text-gray-500">
                    {image.width} × {image.height}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
