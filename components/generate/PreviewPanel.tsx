'use client';

import Image from 'next/image';
import { mediaUrl } from '@/lib/media';

interface PreviewPanelProps {
  title: string;
  imageUrl?: string;
  imageAlt?: string;
  isLoading?: boolean;
  isGenerated?: boolean;
  className?: string;
}

export default function PreviewPanel({
  title,
  imageUrl,
  imageAlt = '',
  isLoading = false,
  isGenerated = false,
  className = ''
}: PreviewPanelProps) {
  return (
    <div className={`bg-gray-800 dark:bg-gray-800 p-6 rounded-xl ${className}`}>
      <h2 className="text-white text-lg font-bold mb-4">{title}</h2>
      
      <div className="aspect-w-16 aspect-h-9 rounded-lg overflow-hidden bg-gray-700 dark:bg-gray-700">
        {imageUrl ? (
          <Image
            src={mediaUrl(imageUrl)}
            alt={imageAlt}
            width={400}
            height={225}
            className="object-cover w-full h-full"
            unoptimized
          />
        ) : (
          <div className="flex items-center justify-center h-full">
            {isLoading ? (
              <div className="flex flex-col items-center gap-2">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                <p className="text-gray-400 dark:text-gray-400">Generating...</p>
              </div>
            ) : (
              <p className="text-gray-400 dark:text-gray-400">
                {isGenerated ? 'Your new creation will appear here' : 'No image selected'}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
