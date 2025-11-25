'use client';

import Image from 'next/image';
import { useState } from 'react';
import { mediaUrl } from '@/lib/media';
import type { ImageRec } from '@/lib/types';

interface UnassignedArtworksProps {
  images: ImageRec[];
  onDragStart?: (imageId: string) => void;
  onDragEnd?: () => void;
}

export default function UnassignedArtworks({
  images,
  onDragStart,
  onDragEnd
}: UnassignedArtworksProps) {
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, imageId: string) => {
    setDraggedImageId(imageId);
    e.dataTransfer.setData('text/plain', imageId);
    e.dataTransfer.effectAllowed = 'move';
    onDragStart?.(imageId);
  };

  const handleDragEnd = () => {
    setDraggedImageId(null);
    onDragEnd?.();
  };

  if (images.length === 0) {
    return (
      <div className="text-center py-16 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-xl mt-8">
        <span className="material-symbols-outlined text-6xl text-gray-400 dark:text-gray-600">
          check_circle
        </span>
        <h3 className="text-xl font-bold mt-4 text-gray-900 dark:text-white">
          All your art is organized!
        </h3>
        <p className="text-gray-500 dark:text-gray-400 mt-2">
          Upload new artwork to assign it to a series.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(158px,1fr))] gap-4 p-4">
      {images.map((image) => (
        <div
          key={image.id}
          className={`flex flex-col gap-3 cursor-grab active:cursor-grabbing transition-all ${
            draggedImageId === image.id ? 'opacity-50 scale-95' : 'hover:scale-105'
          }`}
          draggable
          onDragStart={(e) => handleDragStart(e, image.id)}
          onDragEnd={handleDragEnd}
        >
          <div className="w-full aspect-square rounded-xl overflow-hidden bg-gray-200 dark:bg-gray-700">
            <Image
              src={mediaUrl(image.path)}
              alt={`Unassigned artwork ${image.id}`}
              width={158}
              height={158}
              className="object-cover w-full h-full"
              unoptimized
            />
          </div>
        </div>
      ))}
    </div>
  );
}
