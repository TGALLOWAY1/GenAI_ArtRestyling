'use client';

import Image from 'next/image';
import { mediaUrl } from '@/lib/media';
import { VariationRec } from '@/lib/types';

interface ThumbnailGridProps {
  variations: VariationRec[];
  onSelect?: (variation: VariationRec) => void;
  selectedId?: string;
  isLoading?: boolean;
}

export default function ThumbnailGrid({
  variations,
  onSelect,
  selectedId,
  isLoading = false
}: ThumbnailGridProps) {
  // Fill empty slots to show 6 total thumbnails
  const emptySlots = Math.max(0, 6 - variations.length);
  const allSlots = [
    ...variations,
    ...Array(emptySlots).fill(null)
  ];

  return (
    <div className="mt-8">
      <h3 className="text-white text-lg font-bold mb-4">
        Generated Variations
      </h3>
      
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
        {allSlots.map((variation, index) => (
          <div
            key={variation?.id || `empty-${index}`}
            className={`aspect-square rounded-lg overflow-hidden cursor-pointer transition-all ${
              variation && selectedId === variation.id
                ? 'ring-2 ring-primary'
                : 'hover:ring-2 hover:ring-primary/50'
            }`}
            onClick={() => variation && onSelect?.(variation)}
          >
            {variation ? (
              <Image
                src={mediaUrl(variation.path)}
                alt={`Generated variation ${index + 1}`}
                width={100}
                height={100}
                className="object-cover w-full h-full"
                unoptimized
              />
            ) : (
              <div className="w-full h-full bg-gray-700 dark:bg-gray-700 flex items-center justify-center">
                {isLoading && index === variations.length ? (
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                ) : (
                  <span className="text-gray-500 dark:text-gray-500 text-xs">Empty</span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
      
      {variations.length === 0 && !isLoading && (
        <div className="text-center py-8">
          <p className="text-gray-400 dark:text-gray-400">
            No variations generated yet. Create your first variation above!
          </p>
        </div>
      )}
    </div>
  );
}
