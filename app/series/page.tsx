'use client';

import { useState, useEffect } from 'react';
import { mediaUrl } from '@/lib/media';
import type { ImageRec } from '@/lib/types';
import SeriesGrid from '@/components/series/SeriesGrid';
import UnassignedArtworks from '@/components/series/UnassignedArtworks';
import CreateSeriesModal from '@/components/series/CreateSeriesModal';

interface Series {
  id: string;
  name: string;
  count: number;
  coverImage?: string;
}

export default function SeriesPage() {
  const [series, setSeries] = useState<Series[]>([]);
  const [unassignedImages, setUnassignedImages] = useState<ImageRec[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const response = await fetch('/api/images');
      if (response.ok) {
        const data = await response.json();
        const images = data.originals || [];
        
        // Group images by series
        const seriesMap = new Map<string, { count: number; coverImage?: string }>();
        const unassigned: ImageRec[] = [];
        
        images.forEach((img: ImageRec) => {
          if (img.series_tags) {
            const existing = seriesMap.get(img.series_tags) || { count: 0 };
            seriesMap.set(img.series_tags, {
              count: existing.count + 1,
              coverImage: existing.coverImage || img.path
            });
          } else {
            unassigned.push(img);
          }
        });
        
        const seriesList = Array.from(seriesMap.entries()).map(([name, data]) => ({
          id: name, // Use name as ID for simplicity
          name,
          count: data.count,
          coverImage: data.coverImage
        }));
        
        setSeries(seriesList);
        setUnassignedImages(unassigned);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    }
  };

  const handleCreateSeries = async (name: string, description?: string) => {
    try {
      // Create a new series by assigning the first unassigned image to it
      if (unassignedImages.length > 0) {
        const response = await fetch('/api/series', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ 
            ids: [unassignedImages[0].id], 
            series_tags: name 
          }),
        });
        
        if (response.ok) {
          await loadData(); // Refresh data
        }
      } else {
        // Just create an empty series
        setSeries(prev => [...prev, { id: name, name, count: 0 }]);
      }
    } catch (error) {
      console.error('Failed to create series:', error);
      throw error;
    }
  };

  const handleSeriesDrop = async (seriesId: string, imageId: string) => {
    try {
      const response = await fetch('/api/series', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          ids: [imageId], 
          series_tags: seriesId 
        }),
      });
      
      if (response.ok) {
        await loadData(); // Refresh data
      }
    } catch (error) {
      console.error('Failed to assign image to series:', error);
    }
  };

  const handleSeriesClick = (seriesId: string) => {
    // Navigate to series detail or filter gallery by series
    console.log('Navigate to series:', seriesId);
  };

  return (
    <div className="relative flex h-auto min-h-screen w-full flex-col group/design-root overflow-x-hidden">
      <div className="layout-container flex h-full grow flex-col">
        <div className="px-4 md:px-10 lg:px-20 xl:px-40 flex flex-1 justify-center py-5">
          <div className="layout-content-container flex flex-col max-w-7xl flex-1">
            {/* Header */}
            <div className="flex flex-wrap justify-between gap-3 p-4">
              <div className="flex min-w-72 flex-col gap-3">
                <p className="text-4xl font-bold leading-tight tracking-[-0.033em] text-gray-900 dark:text-white">
                  My Art Series
                </p>
                <p className="text-gray-500 dark:text-gray-400 text-base font-normal leading-normal">
                  Organize your artwork into series to showcase your creative journey.
                </p>
              </div>
              <button 
                onClick={() => setIsCreateModalOpen(true)}
                className="flex min-w-[84px] max-w-[480px] cursor-pointer items-center justify-center overflow-hidden rounded-lg h-12 px-6 bg-primary text-white text-sm font-bold leading-normal tracking-[0.015em] hover:bg-primary/90 transition-colors"
              >
                <span className="material-symbols-outlined mr-2">add</span>
                <span className="truncate">Create New Series</span>
              </button>
            </div>

            {/* Search */}
            <div className="px-4 py-3">
              <label className="flex flex-col min-w-40 h-12 w-full">
                  <div className="flex w-full flex-1 items-stretch rounded-lg h-full bg-white dark:bg-[#111121] border border-gray-300 dark:border-gray-700">
                  <div className="text-gray-400 flex items-center justify-center pl-4">
                    <span className="material-symbols-outlined">search</span>
                  </div>
                  <input 
                    className="form-input flex w-full min-w-0 flex-1 resize-none overflow-hidden rounded-lg text-gray-900 dark:text-white focus:outline-0 focus:ring-0 border-none bg-transparent h-full placeholder:text-gray-400 dark:placeholder-gray-500 px-4 pl-2 text-base font-normal leading-normal" 
                    placeholder="Search for a series by name" 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </label>
            </div>

            {/* Series Grid */}
            <SeriesGrid
              series={series}
              onSeriesClick={handleSeriesClick}
              onSeriesDrop={handleSeriesDrop}
              searchQuery={searchQuery}
            />

            {/* Unassigned Artworks */}
            <div className="border-t border-gray-200 dark:border-gray-800 mt-8">
              <h2 className="text-2xl font-bold leading-tight tracking-[-0.015em] px-4 pb-3 pt-8 text-gray-900 dark:text-white">
                Unassigned Artworks
              </h2>
              <p className="text-gray-500 dark:text-gray-400 text-base font-normal leading-normal px-4 pb-4">
                Drag and drop these artworks into a series above.
              </p>
              
              <UnassignedArtworks
                images={unassignedImages}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Create Series Modal */}
      <CreateSeriesModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreateSeries={handleCreateSeries}
      />
    </div>
  );
}
