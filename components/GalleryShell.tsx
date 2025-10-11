"use client";

import { useState, useCallback, useMemo } from 'react';
import { LayoutMode, GalleryItem } from '@/lib/types';
import { 
  useLayout, 
  getLayoutClasses, 
  getItemClasses, 
  sortItemsForLayout,
  filterItems 
} from '@/lib/gallery';
import GalleryGrid from './GalleryGrid';
import GalleryMasonry from './GalleryMasonry';
import GalleryJustified from './GalleryJustified';

interface GalleryShellProps {
  items: GalleryItem[];
  onItemClick?: (item: GalleryItem) => void;
  onItemError?: (item: GalleryItem, error: Error) => void;
  className?: string;
}

export default function GalleryShell({ 
  items, 
  onItemClick, 
  onItemError,
  className = '' 
}: GalleryShellProps) {
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('grid');
  const [tileSize, setTileSize] = useState(256);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Filter and sort items
  const filteredItems = useMemo(() => {
    const filtered = filterItems(items, searchQuery, selectedTags);
    return sortItemsForLayout(filtered, layoutMode);
  }, [items, searchQuery, selectedTags, layoutMode]);

  // Get available tags
  const availableTags = useMemo(() => {
    const tags = new Set<string>();
    items.forEach(item => {
      item.tags?.forEach(tag => tags.add(tag));
    });
    return Array.from(tags).sort();
  }, [items]);

  const handleLayoutChange = useCallback((mode: LayoutMode) => {
    setLayoutMode(mode);
  }, []);

  const handleTileSizeChange = useCallback((size: number) => {
    setTileSize(Math.max(128, Math.min(512, size)));
  }, []);

  const handleTagToggle = useCallback((tag: string) => {
    setSelectedTags(prev => 
      prev.includes(tag) 
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedTags([]);
  }, []);

  const layoutAdapter = useLayout(layoutMode, tileSize);

  return (
    <div className={`w-full ${className}`}>
      {/* Controls */}
      <div className="mb-6 p-4 bg-white rounded-lg shadow-sm border">
        <div className="flex flex-wrap items-center gap-4 mb-4">
          {/* Layout Mode */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">Layout:</label>
            <div className="flex bg-gray-100 rounded-lg p-1">
              {(['grid', 'masonry', 'justified'] as LayoutMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => handleLayoutChange(mode)}
                  className={`px-3 py-1 text-sm rounded-md transition-colors ${
                    layoutMode === mode
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {mode.charAt(0).toUpperCase() + mode.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {/* Tile Size */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">
              Size: {tileSize}px
            </label>
            <input
              type="range"
              min="128"
              max="512"
              step="32"
              value={tileSize}
              onChange={(e) => handleTileSizeChange(parseInt(e.target.value))}
              className="w-24"
            />
          </div>

          {/* Search */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700">Search:</label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search images..."
              className="px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Clear Filters */}
          {(searchQuery || selectedTags.length > 0) && (
            <button
              onClick={handleClearFilters}
              className="px-3 py-1 text-sm text-gray-600 hover:text-gray-900 border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Clear Filters
            </button>
          )}
        </div>

        {/* Tags */}
        {availableTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-sm font-medium text-gray-700">Tags:</label>
            {availableTags.map((tag) => (
              <button
                key={tag}
                onClick={() => handleTagToggle(tag)}
                className={`px-2 py-1 text-xs rounded-full transition-colors ${
                  selectedTags.includes(tag)
                    ? 'bg-blue-100 text-blue-800 border border-blue-200'
                    : 'bg-gray-100 text-gray-600 border border-gray-200 hover:bg-gray-200'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}

        {/* Results Count */}
        <div className="mt-3 text-sm text-gray-600">
          Showing {filteredItems.length} of {items.length} images
        </div>
      </div>

      {/* Gallery Content */}
      <div className="min-h-[400px]">
        {filteredItems.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg mb-4">
              {items.length === 0 ? 'No images found' : 'No images match your filters'}
            </div>
            {items.length === 0 ? (
              <div className="text-gray-400 text-sm">
                Upload some images to get started
              </div>
            ) : (
              <button
                onClick={handleClearFilters}
                className="text-blue-600 hover:text-blue-700 text-sm"
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <>
            {layoutMode === 'grid' && (
              <GalleryGrid
                items={filteredItems}
                tileSize={tileSize}
                onItemClick={onItemClick}
                onItemError={onItemError}
              />
            )}
            
            {layoutMode === 'masonry' && (
              <GalleryMasonry
                items={filteredItems}
                tileSize={tileSize}
                onItemClick={onItemClick}
                onItemError={onItemError}
              />
            )}
            
            {layoutMode === 'justified' && (
              <GalleryJustified
                items={filteredItems}
                tileSize={tileSize}
                onItemClick={onItemClick}
                onItemError={onItemError}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
