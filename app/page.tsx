'use client';

import { useState, useEffect } from 'react';
import Header from '@/components/shared/Header';
import Sidebar from '@/components/shared/Sidebar';
import Gallery from '@/components/Gallery';
import UploadModal from '@/components/UploadModal';
import type { ImageRec, VariationRec } from '@/lib/types';

export default function GalleryPage() {
  const [originals, setOriginals] = useState<ImageRec[]>([]);
  const [, setVariations] = useState<VariationRec[]>([]);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [filteredSeries, setFilteredSeries] = useState<string | null>(null);

  // Load images on component mount
  useEffect(() => {
    loadImages();
  }, []);

  const loadImages = async () => {
    try {
      const response = await fetch('/api/images');
      if (!response.ok) {
        throw new Error('Failed to load images');
      }
      const data = await response.json();
      setOriginals(data.originals || []);
      setVariations(data.variations || []);
    } catch (err) {
      console.error('Error loading images:', err);
    }
  };

  const handleUploadRecord = (record: ImageRec) => {
    // Optimistically add to originals at top
    setOriginals(prev => [record, ...prev]);
  };

  const handleOriginalDelete = async (id: string) => {
    try {
      const response = await fetch('/api/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids: [id] }),
      });

      if (!response.ok) {
        throw new Error('Failed to delete image');
      }

      await loadImages();
    } catch (err) {
      console.error('Error deleting image:', err);
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    try {
      const response = await fetch('/api/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids }),
      });

      if (!response.ok) {
        throw new Error('Failed to delete images');
      }

      await loadImages();
    } catch (err) {
      console.error('Error deleting images:', err);
    }
  };

  const handleSeriesChange = async (ids: string[], series_tags: string | null) => {
    try {
      const response = await fetch('/api/series', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ids, series_tags }),
      });

      if (!response.ok) {
        throw new Error('Failed to update series_tags');
      }

      await loadImages();
    } catch (err) {
      console.error('Error updating series_tags:', err);
    }
  };

  const handleNavigate = (id: string) => {
    window.location.href = `/image/${id}`;
  };

  // Extract series list for sidebar
  const seriesMap = new Map<string, number>();
  originals.forEach(img => {
    if (img.series_tags) {
      seriesMap.set(img.series_tags, (seriesMap.get(img.series_tags) || 0) + 1);
    }
  });
  const seriesList = Array.from(seriesMap.entries()).map(([name, count]) => ({ name, count }));

  // Filter images based on selected series
  const filteredOriginals = filteredSeries 
    ? originals.filter(img => img.series_tags === filteredSeries)
    : originals;

  const handleSeriesFilter = (seriesName: string | null) => {
    setFilteredSeries(seriesName);
  };

  const handleDeleteSeries = async (seriesName: string) => {
    try {
      // Find all images in this series
      const imagesInSeries = originals.filter(img => img.series_tags === seriesName);
      
      if (imagesInSeries.length === 0) {
        // No images to delete, just remove the series from manifest
        const removeResponse = await fetch('/api/series', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ seriesName })
        });

        if (!removeResponse.ok) {
          throw new Error('Failed to remove series');
        }
      } else {
        // Delete all images in the series
        const imageIds = imagesInSeries.map(img => img.id);
        const deleteResponse = await fetch('/api/delete', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: imageIds })
        });

        if (!deleteResponse.ok) {
          throw new Error('Failed to delete images');
        }
      }

      // Refresh the gallery
      await loadImages();

      // Clear filter if we were viewing this series
      if (filteredSeries === seriesName) {
        setFilteredSeries(null);
      }
    } catch (error) {
      console.error('Failed to delete series:', error);
    }
  };

  return (
    <div className="relative flex h-auto min-h-screen w-full flex-col group/design-root overflow-x-hidden">
      <div className="layout-container flex h-full grow flex-col">
        <Header />
        
        <div className="pt-[60px] flex flex-1">
          <Sidebar 
            seriesList={seriesList}
            onCreateSeries={() => {
              // Navigate to series management page
              window.location.href = '/series';
            }}
            onSeriesFilter={handleSeriesFilter}
            onDeleteSeries={handleDeleteSeries}
            filteredSeries={filteredSeries}
          />
          
          <main className="flex-1 flex flex-col">
            {/* Top ribbon with File/Edit/Organize/View tabs */}
            <div className="border-b border-solid border-white/10 bg-[#f6f6f8] dark:bg-[#111121]">
              <div className="pb-0">
                <div className="flex border-b border-white/10 px-4 gap-8">
                  <button 
                    onClick={() => setIsUploadOpen(true)}
                    className="flex flex-col items-center justify-center border-b-[3px] border-b-primary dark:border-b-primary-dark text-primary dark:text-primary-dark pb-[13px] pt-4"
                  >
                    <p className="text-sm font-bold leading-normal tracking-[0.015em]">File</p>
                  </button>
                  <button 
                    onClick={() => {
                      if (selectedId) {
                        window.location.href = `/editor/${selectedId}`;
                      } else {
                        alert('Please select an image to edit');
                      }
                    }}
                    className="flex flex-col items-center justify-center border-b-[3px] border-b-transparent text-gray-400 dark:text-gray-500 pb-[13px] pt-4 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <p className="text-sm font-bold leading-normal tracking-[0.015em]">Edit</p>
                  </button>
                  <button 
                    onClick={() => {
                      window.location.href = '/series';
                    }}
                    className="flex flex-col items-center justify-center border-b-[3px] border-b-transparent text-gray-400 dark:text-gray-500 pb-[13px] pt-4 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <p className="text-sm font-bold leading-normal tracking-[0.015em]">Organize</p>
                  </button>
                  <button 
                    onClick={() => {
                      if (selectedId) {
                        window.location.href = `/generate/${selectedId}`;
                      } else {
                        alert('Please select an image to generate variations');
                      }
                    }}
                    className="flex flex-col items-center justify-center border-b-[3px] border-b-transparent text-gray-400 dark:text-gray-500 pb-[13px] pt-4 hover:text-gray-600 dark:hover:text-gray-300"
                  >
                    <p className="text-sm font-bold leading-normal tracking-[0.015em]">Generate</p>
                  </button>
                </div>
              </div>
              
              {/* Toolbar with New/Import/Export buttons */}
              <div className="flex justify-start gap-2 px-4 py-2">
                <button 
                  onClick={() => setIsUploadOpen(true)}
                  className="p-2 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-lg flex flex-col items-center text-xs gap-1"
                >
                  <span className="material-symbols-outlined">add_box</span>
                  <span>New</span>
                </button>
                <button 
                  onClick={() => setIsUploadOpen(true)}
                  className="p-2 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-lg flex flex-col items-center text-xs gap-1"
                >
                  <span className="material-symbols-outlined">file_upload</span>
                  <span>Import</span>
                </button>
                <button className="p-2 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-lg flex flex-col items-center text-xs gap-1">
                  <span className="material-symbols-outlined">file_download</span>
                  <span>Export</span>
                </button>
              </div>
            </div>
            
            {/* Main gallery area */}
            <div className="flex-1 overflow-y-auto p-6">
              <Gallery
                items={filteredOriginals}
                selectedId={selectedId || undefined}
                selectedIds={selectedIds}
                onSelect={(id) => {
                  setSelectedId(id);
                  setSelectedIds([]); // Clear multi-select when single selecting
                }}
                onMultiSelect={(ids) => {
                  setSelectedIds(ids);
                  // If selecting a single item, also set it as the main selected
                  if (ids.length === 1) {
                    setSelectedId(ids[0]);
                  } else {
                    setSelectedId(null);
                  }
                }}
                onNavigate={handleNavigate}
                onDelete={handleOriginalDelete}
                onBulkDelete={handleBulkDelete}
                onSeriesChange={handleSeriesChange}
                onDeleteSeries={handleDeleteSeries}
                multiSelect={true}
              />
            </div>
            
            {/* Footer with item count and zoom controls */}
            <footer className="border-t border-solid border-white/10 px-4 py-2 bg-[#f6f6f8] dark:bg-[#111121] text-gray-500 dark:text-gray-400 text-xs">
              <div className="flex justify-between items-center">
                <p>{filteredOriginals.length} items{filteredSeries ? ` in "${filteredSeries}"` : ''}</p>
                <div className="flex items-center gap-2">
                  <span>Zoom:</span>
                  <button className="material-symbols-outlined text-sm">remove</button>
                  <span>100%</span>
                  <button className="material-symbols-outlined text-sm">add</button>
                </div>
              </div>
            </footer>
          </main>
        </div>
      </div>

      {/* Upload Modal */}
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onRecord={handleUploadRecord}
      />
    </div>
  );
}