'use client';

import Image from 'next/image';
import { mediaUrl } from '@/lib/media';

interface SeriesCardProps {
  id: string;
  name: string;
  count: number;
  coverImage?: string;
  onClick?: (id: string) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
}

export default function SeriesCard({
  id,
  name,
  count,
  coverImage,
  onClick,
  onDragOver,
  onDrop
}: SeriesCardProps) {
  return (
    <div 
      className="flex flex-col gap-3 pb-3 border border-gray-200 dark:border-gray-800 rounded-xl p-4 transition-all hover:shadow-lg hover:border-primary/50 dark:hover:border-primary/50 cursor-pointer"
      onClick={() => onClick?.(id)}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      {/* Cover Image */}
      <div className="w-full aspect-video rounded-lg overflow-hidden bg-gray-200 dark:bg-gray-700">
        {coverImage ? (
          <Image
            src={mediaUrl(coverImage)}
            alt={`${name} series cover`}
            width={200}
            height={112}
            className="object-cover w-full h-full"
            unoptimized
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <span className="material-symbols-outlined text-gray-400 dark:text-gray-500 text-4xl">
              image
            </span>
          </div>
        )}
      </div>
      
      {/* Series Info */}
      <div>
        <p className="text-lg font-medium leading-normal text-gray-900 dark:text-white">
          {name}
        </p>
        <p className="text-gray-500 dark:text-gray-400 text-sm font-normal leading-normal">
          {count} {count === 1 ? 'piece' : 'pieces'}
        </p>
      </div>
    </div>
  );
}
