'use client';

import { useState } from 'react';
import SeriesCard from './SeriesCard';

interface Series {
  id: string;
  name: string;
  count: number;
  coverImage?: string;
}

interface SeriesGridProps {
  series: Series[];
  onSeriesClick?: (id: string) => void;
  onSeriesDrop?: (seriesId: string, imageId: string) => void;
  searchQuery?: string;
}

export default function SeriesGrid({
  series,
  onSeriesClick,
  onSeriesDrop,
  searchQuery = ''
}: SeriesGridProps) {
  const [draggedImageId, setDraggedImageId] = useState<string | null>(null);

  // Filter series based on search query
  const filteredSeries = series.filter(seriesItem =>
    seriesItem.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent, seriesId: string) => {
    e.preventDefault();
    const imageId = e.dataTransfer.getData('text/plain');
    if (imageId && onSeriesDrop) {
      onSeriesDrop(seriesId, imageId);
    }
    setDraggedImageId(null);
  };

  if (filteredSeries.length === 0) {
    return (
      <div className="text-center py-16">
        <span className="material-symbols-outlined text-6xl text-gray-400 dark:text-gray-600">
          folder_open
        </span>
        <h3 className="text-xl font-bold mt-4 text-gray-900 dark:text-white">
          {searchQuery ? 'No series found' : 'No series yet'}
        </h3>
        <p className="text-gray-500 dark:text-gray-400 mt-2">
          {searchQuery 
            ? `No series match "${searchQuery}"`
            : 'Create your first series to organize your artwork'
          }
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4 p-4">
      {filteredSeries.map((seriesItem) => (
        <SeriesCard
          key={seriesItem.id}
          id={seriesItem.id}
          name={seriesItem.name}
          count={seriesItem.count}
          coverImage={seriesItem.coverImage}
          onClick={onSeriesClick}
          onDragOver={handleDragOver}
          onDrop={(e) => handleDrop(e, seriesItem.id)}
        />
      ))}
    </div>
  );
}
