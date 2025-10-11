"use client";

import { AlertTriangle, Image as ImageIcon } from 'lucide-react';
import { getFilename } from '@/lib/media-client';

interface SkeletonImageProps {
  fileName?: string;
  width?: number;
  height?: number;
  className?: string;
  error?: boolean;
  message?: string;
}

export default function SkeletonImage({ 
  fileName, 
  width = 200, 
  height = 200, 
  className = '',
  error = false,
  message
}: SkeletonImageProps) {
  const displayName = fileName ? getFilename(fileName) : 'Unknown';
  
  return (
    <div 
      className={`flex items-center justify-center bg-gray-100 border border-gray-200 rounded-lg ${className}`}
      style={{ width, height }}
    >
      <div className="text-center p-4">
        {error ? (
          <>
            <AlertTriangle size={32} className="text-red-500 mx-auto mb-2" />
            <div className="text-sm font-medium text-red-600 mb-1">Failed to load</div>
            <div className="text-xs text-gray-500 break-all">{displayName}</div>
            {message && (
              <div className="text-xs text-gray-400 mt-1">{message}</div>
            )}
          </>
        ) : (
          <>
            <ImageIcon size={32} className="text-gray-400 mx-auto mb-2" />
            <div className="text-sm font-medium text-gray-600 mb-1">Loading...</div>
            <div className="text-xs text-gray-500 break-all">{displayName}</div>
          </>
        )}
      </div>
    </div>
  );
}

// Animated skeleton for loading states
export function ImageSkeleton({ className = '' }: { className?: string }) {
  return (
    <div className={`animate-pulse bg-gray-200 rounded-lg ${className}`}>
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-400">
          <ImageIcon size={32} />
        </div>
      </div>
    </div>
  );
}
