'use client';

// /components/Gallery.tsx
// === CURSOR: PURPOSE === Thumbnails of originals. Click selects current.
// === CURSOR: SAFE EDIT ZONE — Spacing & tile size only ===

import { ImageRec } from '@/lib/core';
import { mediaUrl } from '@/lib/media';
import { useEffect } from 'react';

interface GalleryProps {
  items: ImageRec[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onDelete?: (id: string) => void;
}

// === CURSOR: SAFE EDIT ZONE — Grid layout and tile size ===
function TileGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
      {children}
    </div>
  );
}

function ImageTile({ 
  item, 
  isSelected, 
  onClick 
}: { 
  item: ImageRec; 
  isSelected: boolean; 
  onClick: () => void; 
}) {
  return (
    <button
      onClick={onClick}
      className={`
        aspect-square relative overflow-hidden rounded-lg transition-all duration-200
        ${isSelected 
          ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]' 
          : 'hover:ring-2 hover:ring-[var(--border)]'
        }
      `}
      aria-label={`Select image ${item.id}`}
    >
      <img
        src={mediaUrl(item.path)}
        alt={`Original artwork ${item.id}`}
        className="w-full h-full object-cover"
        onLoad={() => {
          console.log('✅ Image loaded successfully:', item.path, 'URL:', mediaUrl(item.path));
        }}
        onError={(e) => {
          const target = e.target as HTMLImageElement;
          console.error('❌ Image failed to load:', item.path, 'URL:', mediaUrl(item.path), 'Current src:', target.src);
          target.src = '/placeholder.svg';
        }}
      />
      {isSelected && (
        <div className="absolute inset-0 bg-[var(--accent-light)] flex items-center justify-center">
          <div className="w-3 h-3 bg-[var(--accent)] rounded-full" />
        </div>
      )}
    </button>
  );
}
// === END SAFE EDIT ZONE ===

export default function Gallery({ items, selectedId, onSelect, onDelete }: GalleryProps) {
  // Handle keyboard events for deletion
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Delete' && selectedId && onDelete) {
        if (window.confirm('Are you sure you want to delete this image?')) {
          onDelete(selectedId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedId, onDelete]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-md">
        <h2 className="text-lg font-semibold mb-md text-[var(--fg-900)]">
          Original Images
        </h2>
        
        {items.length === 0 ? (
          <div className="text-center py-xl">
            <p className="text-[var(--fg-400)]">No original images found</p>
            <p className="text-sm text-[var(--fg-300)] mt-sm">
              Add images to the IMAGES/ folder
            </p>
          </div>
        ) : (
          <TileGrid>
            {items.map((item) => (
              <ImageTile
                key={item.id}
                item={item}
                isSelected={item.id === selectedId}
                onClick={() => onSelect(item.id)}
              />
            ))}
          </TileGrid>
        )}
      </div>
    </div>
  );
}
