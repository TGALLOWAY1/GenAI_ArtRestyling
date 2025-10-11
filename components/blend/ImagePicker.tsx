// /components/blend/ImagePicker.tsx
// Modal for selecting a second image to blend with

'use client';

import { useState, useEffect, useCallback } from 'react';
import { mediaUrl } from '@/lib/media';
import type { ImageRec, VariationRec } from '@/lib/types';

interface ImagePickerProps {
  onSelect: (imageId: string) => void;
  onClose: () => void;
  excludeId?: string; // Don't show this image in the picker
}

interface ImageItem {
  id: string;
  type: 'original' | 'variation';
  path: string;
  width: number;
  height: number;
  createdAt: number;
  parentId?: string;
}

export default function ImagePicker({ onSelect, onClose, excludeId }: ImagePickerProps) {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>('');

  const loadImages = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      
      const response = await fetch('/api/images');
      if (!response.ok) {
        throw new Error('Failed to load images');
      }
      
      const data = await response.json();
      
      // Combine originals and variations into a single list
      const allImages: ImageItem[] = [
        ...(data.originals || []).map((img: ImageRec) => ({
          id: img.id,
          type: 'original' as const,
          path: img.path,
          width: img.width,
          height: img.height,
          createdAt: img.createdAt
        })),
        ...(data.variations || []).map((var_: VariationRec) => ({
          id: var_.id,
          type: 'variation' as const,
          path: var_.path,
          width: var_.width,
          height: var_.height,
          createdAt: var_.createdAt,
          parentId: var_.parentId
        }))
      ];

      // Filter out excluded image
      const filteredImages = excludeId 
        ? allImages.filter(img => img.id !== excludeId)
        : allImages;

      // Sort by creation date (newest first)
      filteredImages.sort((a, b) => b.createdAt - a.createdAt);
      
      setImages(filteredImages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error loading images:', err);
    } finally {
      setLoading(false);
    }
  }, [excludeId]);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  const handleImageClick = (imageId: string) => {
    onSelect(imageId);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-[var(--bg-secondary)] rounded-lg shadow-lg max-w-4xl w-full max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-lg border-b border-[var(--border)]">
          <h2 className="text-xl font-semibold text-[var(--fg-900)]">
            Select Image to Blend With
          </h2>
          <button
            onClick={onClose}
            className="btn btn-sm btn-secondary"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-lg">
          {loading ? (
            <div className="text-center py-lg">
              <div className="text-[var(--fg-400)]">Loading images...</div>
            </div>
          ) : error ? (
            <div className="text-center py-lg">
              <div className="text-[var(--error)] mb-md">Error: {error}</div>
              <button onClick={loadImages} className="btn btn-primary">
                Retry
              </button>
            </div>
          ) : images.length === 0 ? (
            <div className="text-center py-lg">
              <div className="text-[var(--fg-400)]">No images available</div>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-md">
              {images.map((image) => (
                <div
                  key={image.id}
                  onClick={() => handleImageClick(image.id)}
                  className="aspect-square bg-[var(--bg-tertiary)] rounded-lg overflow-hidden cursor-pointer hover:ring-2 hover:ring-[var(--accent)] transition-all group"
                >
                  <img
                    src={mediaUrl(image.path)}
                    alt={`${image.type} ${image.id}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = '/placeholder.svg';
                    }}
                  />
                  
                  {/* Overlay with info */}
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-end">
                    <div className="p-sm text-white opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="text-xs font-medium">
                        {image.type === 'original' ? '📷' : '🎨'} {image.type}
                      </div>
                      <div className="text-xs text-gray-300">
                        {image.width}×{image.height}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-lg border-t border-[var(--border)]">
          <div className="flex justify-between items-center">
            <div className="text-sm text-[var(--fg-400)]">
              {images.length} image{images.length !== 1 ? 's' : ''} available
            </div>
            <button
              onClick={onClose}
              className="btn btn-secondary"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
