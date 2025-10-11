"use client";

import { GalleryItem } from '@/lib/types';
import ImageCard from './ImageCard';

interface GalleryMasonryProps {
  items: GalleryItem[];
  tileSize: number;
  onItemClick?: (item: GalleryItem) => void;
  onItemError?: (item: GalleryItem, error: Error) => void;
}

export default function GalleryMasonry({ 
  items, 
  tileSize, 
  onItemClick, 
  onItemError
}: GalleryMasonryProps) {
  return (
    <div 
      className="columns-1 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-4 space-y-4"
      style={{
        columnWidth: `${tileSize}px`
      }}
    >
      {items.map((item) => (
        <div key={item.id} className="break-inside-avoid">
          <ImageCard
            item={item}
            layoutMode="masonry"
            tileSize={tileSize}
            onClick={onItemClick}
            onError={onItemError}
          />
        </div>
      ))}
    </div>
  );
}
