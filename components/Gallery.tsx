'use client';

import { ImageRec, VariationRec } from '@/lib/types';
import { mediaUrl } from '@/lib/media';
import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';

interface GalleryProps {
  items: (ImageRec | VariationRec)[];
  selectedId?: string;
  selectedIds?: string[];
  onSelect: (id: string) => void;
  onMultiSelect?: (ids: string[]) => void;
  onNavigate?: (id: string) => void;
  onDelete?: (id: string) => void;
  onBulkDelete?: (ids: string[]) => void;
  onSeriesChange?: (ids: string[], series_tags: string | null) => void;
  onDeleteSeries?: (seriesName: string) => void;
  multiSelect?: boolean;
}

// Helper function to get series_tags
function getSeriesTags(item: ImageRec | VariationRec): string | undefined {
  return 'series_tags' in item ? item.series_tags : undefined;
}

// Group items by series_tags
function groupBySeriesTags(items: (ImageRec | VariationRec)[]): Array<{
  series_tags: string | null;
  items: (ImageRec | VariationRec)[];
}> {
  const groups = new Map<string | null, (ImageRec | VariationRec)[]>();
  
  for (const item of items) {
    const series_tags = getSeriesTags(item) || null;
    if (!groups.has(series_tags)) {
      groups.set(series_tags, []);
    }
    groups.get(series_tags)!.push(item);
  }
  
  // Convert to array and sort (No Series Tags last)
  const result = Array.from(groups.entries()).map(([series_tags, items]) => ({
    series_tags,
    items: items.sort((a, b) => b.createdAt - a.createdAt) // Newest first
  }));
  
  // Sort groups: series_tags first (alphabetically), then "No Series Tags" last
  return result.sort((a, b) => {
    if (a.series_tags === null || a.series_tags === undefined) return 1;
    if (b.series_tags === null || b.series_tags === undefined) return -1;
    return a.series_tags.localeCompare(b.series_tags);
  });
}

function ImageCard({ 
  item, 
  isSelected,
  onClick,
  onDoubleClick,
  onDelete,
  onSeriesChange,
}: { 
  item: ImageRec | VariationRec; 
  isSelected: boolean;
  onClick: (event: React.MouseEvent) => void;
  onDoubleClick?: (event: React.MouseEvent) => void;
  onDelete?: (id: string) => void;
  onSeriesChange?: (ids: string[], series_tags: string | null) => void;
}) {
  return (
    <div className={`flex flex-col gap-3 pb-3 group ${isSelected ? 'ring-2 ring-primary dark:ring-primary-dark ring-offset-2 rounded-lg' : ''}`}>
      <div className={`relative w-full aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-800 ${isSelected ? 'ring-2 ring-primary dark:ring-primary-dark' : ''}`}>
        <img 
          src={mediaUrl(item.path)}
          alt={`Image ${item.id}`}
          className="w-full h-full object-contain cursor-pointer"
          onClick={onClick}
          onDoubleClick={onDoubleClick}
        />
        
        {/* Selection checkbox - show on hover or when selected */}
        <input 
          className={`absolute top-2 left-2 h-5 w-5 rounded border-gray-300 text-primary dark:text-primary-dark focus:ring-primary dark:focus:ring-primary-dark transition-opacity ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
          type="checkbox"
          checked={isSelected}
          onChange={() => {}} // Controlled by parent
        />

      </div>
    </div>
  );
}

export default function Gallery({ 
  items, 
  selectedId, 
  selectedIds = [],
  onSelect, 
  onMultiSelect,
  onNavigate,
  onDelete, 
  onBulkDelete,
  onSeriesChange,
  onDeleteSeries,
  multiSelect = false 
}: GalleryProps) {
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  
  const groupedItems = useMemo(() => groupBySeriesTags(items), [items]);
  const groupKeys = useMemo(() => groupedItems.map(g => (g.series_tags || 'no-series-tags')), [groupedItems]);
  
  // Initialize expansion state (default expanded)
  useEffect(() => {
    setExpandedGroups(prev => {
      const next = { ...prev };
      let changed = false;
      groupKeys.forEach(key => {
        if (!(key in next)) {
          next[key] = true;
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [groupKeys]);

  const handleImageClick = (itemId: string, event: React.MouseEvent) => {
    if (multiSelect) {
      if (event.ctrlKey || event.metaKey) {
        // Multi-select with Ctrl/Cmd - toggle this item
        const newSelectedIds = selectedIds.includes(itemId)
          ? selectedIds.filter(id => id !== itemId)
          : [...selectedIds, itemId];
        onMultiSelect?.(newSelectedIds);
      } else {
        // Single click in multi-select mode - select this item only
        onMultiSelect?.([itemId]);
      }
    } else {
      // Single select mode
      onSelect(itemId);
    }
  };

  const handleImageDoubleClick = (itemId: string) => {
    onNavigate?.(itemId);
  };

  const handleBulkDelete = () => {
    if (selectedIds.length > 0 && onBulkDelete) {
      if (window.confirm(`Delete ${selectedIds.length} selected image${selectedIds.length > 1 ? 's' : ''}? This action cannot be undone.`)) {
        onBulkDelete(selectedIds);
        onMultiSelect?.([]); // Clear selection
      }
    }
  };

  const handleBulkSeriesChange = (seriesName: string) => {
    if (selectedIds.length > 0 && onSeriesChange) {
      onSeriesChange(selectedIds, seriesName || null);
      onMultiSelect?.([]); // Clear selection
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      {/* Bulk Actions Toolbar */}
      {multiSelect && selectedIds.length > 0 && (
        <div className="sticky top-0 z-10 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {selectedIds.length} image{selectedIds.length > 1 ? 's' : ''} selected
              </span>
              <button
                onClick={() => onMultiSelect?.([])}
                className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
              >
                Clear selection
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleBulkDelete}
                className="px-3 py-1.5 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete Selected
              </button>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Move to series..."
                  className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      handleBulkSeriesChange((e.target as HTMLInputElement).value);
                      (e.target as HTMLInputElement).value = '';
                    }
                  }}
                />
                <button
                  onClick={(e) => {
                    const input = e.currentTarget.previousElementSibling as HTMLInputElement;
                    handleBulkSeriesChange(input.value);
                    input.value = '';
                  }}
                  className="px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
                >
                  Move
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      
      <div className="p-4">
        {items.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-400 dark:text-gray-500">No images found</p>
            <p className="text-sm text-gray-300 dark:text-gray-600 mt-2">
              Upload images or generate variations to get started
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedItems.map(({ series_tags, items: groupItems }) => {
              const key = series_tags || 'no-series-tags';
              const expanded = expandedGroups[key] !== false;
              
              return (
                <div key={key} className="space-y-3">
                  <div className="flex items-center justify-between group">
                    <button
                      onClick={() => setExpandedGroups(prev => ({ ...prev, [key]: !expanded }))}
                      className="flex items-center gap-2 text-md font-medium text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                      aria-expanded={expanded}
                    >
                      <span className={`inline-block transition-transform ${expanded ? 'rotate-90' : ''}`}>▶</span>
                      <span>{series_tags || 'No Series Tags'} ({groupItems.length})</span>
                    </button>
                    
                    {/* Delete series button - only show for series with tags and when onDeleteSeries is provided */}
                    {series_tags && onDeleteSeries && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm(`Delete series "${series_tags}" and all its images? This action cannot be undone.`)) {
                            onDeleteSeries(series_tags);
                          }
                        }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/20"
                        title={`Delete series "${series_tags}"`}
                      >
                        <span className="material-symbols-outlined text-sm text-red-600 dark:text-red-400">delete</span>
                      </button>
                    )}
                  </div>

                  {expanded && (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-6">
                      {groupItems.map((item) => (
                        <ImageCard
                          key={item.id}
                          item={item}
                          isSelected={multiSelect ? selectedIds.includes(item.id) : item.id === selectedId}
                          onClick={(e) => handleImageClick(item.id, e)}
                          onDoubleClick={() => handleImageDoubleClick(item.id)}
                          onDelete={onDelete}
                          onSeriesChange={onSeriesChange}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}