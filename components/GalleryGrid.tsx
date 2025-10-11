"use client";

import { GalleryItem } from '@/lib/types';
import ImageCard from './ImageCard';

interface GalleryGridProps {
  items: GalleryItem[];
  tileSize: number;
  onItemClick?: (item: GalleryItem) => void;
  onItemError?: (item: GalleryItem, error: Error) => void;
}

export default function GalleryGrid({ 
  items, 
  tileSize, 
  onItemClick, 
  onItemError
}: GalleryGridProps) {
  return (
    <div 
      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4"
      style={{
        gridTemplateRows: `repeat(auto-fit, ${tileSize}px)`
      }}
    >
      {items.map((item) => (
        <ImageCard
          key={item.id}
          item={item}
          layoutMode="grid"
          tileSize={tileSize}
          onClick={onItemClick}
          onError={onItemError}
        />
      ))}
    </div>
  );
}
