"use client";

import { useState, useEffect, useRef } from 'react';
import { GalleryItem } from '@/lib/types';
import ImageCard from './ImageCard';

interface GalleryJustifiedProps {
  items: GalleryItem[];
  tileSize: number;
  onItemClick?: (item: GalleryItem) => void;
  onItemError?: (item: GalleryItem, error: Error) => void;
}

export default function GalleryJustified({ 
  items, 
  tileSize, 
  onItemClick, 
  onItemError
}: GalleryJustifiedProps) {
  const [rows, setRows] = useState<GalleryItem[][]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const calculateRows = () => {
      if (!containerRef.current) return;

      const containerWidth = containerRef.current.offsetWidth;
      const padding = 16; // gap between items
      const targetRowHeight = tileSize;
      
      const newRows: GalleryItem[][] = [];
      let currentRow: GalleryItem[] = [];
      let currentRowWidth = 0;
      
      for (const item of items) {
        const aspectRatio = item.width / item.height;
        const itemWidth = targetRowHeight * aspectRatio;
        
        if (currentRowWidth + itemWidth + (currentRow.length * padding) > containerWidth && currentRow.length > 0) {
          // Start new row
          newRows.push(currentRow);
          currentRow = [item];
          currentRowWidth = itemWidth;
        } else {
          currentRow.push(item);
          currentRowWidth += itemWidth;
        }
      }
      
      if (currentRow.length > 0) {
        newRows.push(currentRow);
      }
      
      setRows(newRows);
    };

    calculateRows();
    
    const handleResize = () => {
      calculateRows();
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [items, tileSize]);

  return (
    <div ref={containerRef} className="space-y-4">
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="flex gap-4 justify-start">
          {row.map((item) => {
            const aspectRatio = item.width / item.height;
            const height = tileSize;
            const width = height * aspectRatio;
            
            return (
              <div key={item.id} style={{ width, height }}>
                <ImageCard
                  item={item}
                  layoutMode="justified"
                  tileSize={tileSize}
                  onClick={onItemClick}
                  onError={onItemError}
                />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
