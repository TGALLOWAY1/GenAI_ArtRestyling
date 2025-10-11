import { LayoutMode, GalleryItem } from './types';

/**
 * Layout adapter interface
 */
export interface LayoutAdapter {
  classNames: string;
  computeRow?: (items: GalleryItem[], containerWidth: number) => GalleryItem[][];
}

/**
 * Grid layout adapter - uniform grid with fixed aspect ratio
 */
export function useGridLayout(tileSize: number = 256): LayoutAdapter {
  return {
    classNames: `grid gap-4 auto-rows-[${tileSize}px]`,
    computeRow: undefined // CSS Grid handles this automatically
  };
}

/**
 * Masonry layout adapter - CSS masonry with varying heights
 */
export function useMasonryLayout(tileSize: number = 256): LayoutAdapter {
  return {
    classNames: `grid gap-4 auto-rows-[${tileSize}px]`,
    computeRow: undefined // CSS Grid handles this automatically
  };
}

/**
 * Justified layout adapter - rows with consistent height, varying widths
 */
export function useJustifiedLayout(targetRowHeight: number = 256): LayoutAdapter {
  return {
    classNames: 'flex flex-col gap-4',
    computeRow: (items: GalleryItem[], containerWidth: number) => {
      const rows: GalleryItem[][] = [];
      let currentRow: GalleryItem[] = [];
      let currentRowWidth = 0;
      const padding = 16; // gap between items
      
      for (const item of items) {
        const aspectRatio = item.width / item.height;
        const itemWidth = targetRowHeight * aspectRatio;
        
        if (currentRowWidth + itemWidth + (currentRow.length * padding) > containerWidth && currentRow.length > 0) {
          // Start new row
          rows.push(currentRow);
          currentRow = [item];
          currentRowWidth = itemWidth;
        } else {
          currentRow.push(item);
          currentRowWidth += itemWidth;
        }
      }
      
      if (currentRow.length > 0) {
        rows.push(currentRow);
      }
      
      return rows;
    }
  };
}

/**
 * Get layout adapter based on mode
 */
export function useLayout(mode: LayoutMode, tileSize: number = 256): LayoutAdapter {
  switch (mode) {
    case 'grid':
      return useGridLayout(tileSize);
    case 'masonry':
      return useMasonryLayout(tileSize);
    case 'justified':
      return useJustifiedLayout(tileSize);
    default:
      return useGridLayout(tileSize);
  }
}

/**
 * Safe image data helpers
 */
export function getSafeImageData(item: GalleryItem) {
  return {
    id: item.id,
    src: item.path,
    thumb: item.thumb,
    width: item.width,
    height: item.height,
    aspectRatio: item.aspectRatio,
    alt: `${item.type} ${item.id}`,
    // Computed display dimensions
    displayWidth: item.displayWidth || item.width,
    displayHeight: item.displayHeight || item.height
  };
}

/**
 * Calculate display dimensions for an item
 */
export function calculateDisplayDimensions(
  item: GalleryItem, 
  containerWidth: number, 
  layoutMode: LayoutMode,
  tileSize: number = 256
): { width: number; height: number } {
  const aspectRatio = item.width / item.height;
  
  switch (layoutMode) {
    case 'grid':
      return {
        width: tileSize,
        height: tileSize
      };
      
    case 'masonry':
      return {
        width: tileSize,
        height: tileSize / aspectRatio
      };
      
    case 'justified':
      // For justified, we calculate based on target row height
      const targetHeight = tileSize;
      return {
        width: targetHeight * aspectRatio,
        height: targetHeight
      };
      
    default:
      return {
        width: tileSize,
        height: tileSize
      };
  }
}

/**
 * Generate CSS custom properties for layout
 */
export function generateLayoutCSS(mode: LayoutMode, tileSize: number = 256): string {
  switch (mode) {
    case 'grid':
      return `
        --tile-size: ${tileSize}px;
        --tile-gap: 1rem;
      `;
      
    case 'masonry':
      return `
        --tile-width: ${tileSize}px;
        --tile-gap: 1rem;
      `;
      
    case 'justified':
      return `
        --row-height: ${tileSize}px;
        --row-gap: 1rem;
      `;
      
    default:
      return `
        --tile-size: ${tileSize}px;
        --tile-gap: 1rem;
      `;
  }
}

/**
 * Get responsive grid columns based on container width
 */
export function getResponsiveColumns(containerWidth: number, tileSize: number = 256): number {
  const gap = 16; // 1rem gap
  const availableWidth = containerWidth - gap;
  const columns = Math.floor(availableWidth / (tileSize + gap));
  return Math.max(1, Math.min(columns, 6)); // Min 1, max 6 columns
}

/**
 * Sort items for optimal layout
 */
export function sortItemsForLayout(items: GalleryItem[], mode: LayoutMode): GalleryItem[] {
  switch (mode) {
    case 'grid':
      // For grid, sort by aspect ratio to balance rows
      return [...items].sort((a, b) => {
        const aRatio = a.width / a.height;
        const bRatio = b.width / b.height;
        return Math.abs(aRatio - 1) - Math.abs(bRatio - 1);
      });
      
    case 'masonry':
      // For masonry, sort by height to create interesting patterns
      return [...items].sort((a, b) => a.height - b.height);
      
    case 'justified':
      // For justified, sort by width to help with row balancing
      return [...items].sort((a, b) => a.width - b.width);
      
    default:
      // Default: sort by creation date (newest first)
      return [...items].sort((a, b) => b.createdAt - a.createdAt);
  }
}

/**
 * Filter items based on search and tags
 */
export function filterItems(
  items: GalleryItem[], 
  searchQuery: string = '', 
  tags: string[] = []
): GalleryItem[] {
  let filtered = items;
  
  // Filter by search query
  if (searchQuery.trim()) {
    const query = searchQuery.toLowerCase();
    filtered = filtered.filter(item => 
      item.id.toLowerCase().includes(query) ||
      item.tags?.some(tag => tag.toLowerCase().includes(query)) ||
      item.params?.prompt?.toLowerCase().includes(query)
    );
  }
  
  // Filter by tags
  if (tags.length > 0) {
    filtered = filtered.filter(item => 
      tags.every(tag => item.tags?.includes(tag))
    );
  }
  
  return filtered;
}

/**
 * Get layout-specific CSS classes
 */
export function getLayoutClasses(mode: LayoutMode, tileSize: number = 256): string {
  const baseClasses = 'w-full';
  
  switch (mode) {
    case 'grid':
      return `${baseClasses} grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4`;
      
    case 'masonry':
      return `${baseClasses} columns-1 sm:columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-4 space-y-4`;
      
    case 'justified':
      return `${baseClasses} space-y-4`;
      
    default:
      return `${baseClasses} grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4`;
  }
}

/**
 * Get item-specific CSS classes for layout
 */
export function getItemClasses(mode: LayoutMode, item: GalleryItem, tileSize: number = 256): string {
  const baseClasses = 'break-inside-avoid cursor-pointer transition-all duration-200 hover:scale-105 hover:shadow-lg';
  
  switch (mode) {
    case 'grid':
      return `${baseClasses} aspect-square overflow-hidden rounded-lg`;
      
    case 'masonry':
      return `${baseClasses} w-full overflow-hidden rounded-lg`;
      
    case 'justified':
      const aspectRatio = item.width / item.height;
      const height = tileSize;
      const width = height * aspectRatio;
      return `${baseClasses} overflow-hidden rounded-lg`;
      
    default:
      return `${baseClasses} aspect-square overflow-hidden rounded-lg`;
  }
}
