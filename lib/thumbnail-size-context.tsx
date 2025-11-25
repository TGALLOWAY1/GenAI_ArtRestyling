'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type ThumbnailSize = 'small' | 'medium' | 'large';

interface ThumbnailSizeContextType {
  size: ThumbnailSize;
  setSize: (size: ThumbnailSize) => void;
  getSizeClasses: () => string;
}

const ThumbnailSizeContext = createContext<ThumbnailSizeContextType | undefined>(undefined);

export function ThumbnailSizeProvider({ children }: { children: ReactNode }) {
  const [size, setSizeState] = useState<ThumbnailSize>('medium');

  // Load size from localStorage on mount
  useEffect(() => {
    const savedSize = localStorage.getItem('thumbnailSize') as ThumbnailSize;
    if (savedSize && ['small', 'medium', 'large'].includes(savedSize)) {
      setSizeState(savedSize);
    }
  }, []);

  const setSize = (newSize: ThumbnailSize) => {
    setSizeState(newSize);
    localStorage.setItem('thumbnailSize', newSize);
  };

  const getSizeClasses = () => {
    switch (size) {
      case 'small':
        return 'grid-cols-3 md:grid-cols-4 lg:grid-cols-6';
      case 'medium':
        return 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
      case 'large':
        return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
      default:
        return 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
    }
  };

  return (
    <ThumbnailSizeContext.Provider value={{ size, setSize, getSizeClasses }}>
      {children}
    </ThumbnailSizeContext.Provider>
  );
}

export function useThumbnailSize() {
  const context = useContext(ThumbnailSizeContext);
  if (context === undefined) {
    throw new Error('useThumbnailSize must be used within a ThumbnailSizeProvider');
  }
  return context;
}
