'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

interface SidebarProps {
  seriesList?: Array<{ name: string; count: number }>;
  onCreateSeries?: () => void;
  onSeriesFilter?: (seriesName: string | null) => void;
  onDeleteSeries?: (seriesName: string) => void;
  filteredSeries?: string | null;
}

export default function Sidebar({ seriesList = [], onCreateSeries, onSeriesFilter, onDeleteSeries, filteredSeries }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="w-64 flex-shrink-0 border-r border-solid border-white/10 bg-[#f6f6f8] dark:bg-[#111121] p-4">
      <div className="flex h-full flex-col justify-between">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <button 
              onClick={() => onSeriesFilter?.(null)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg w-full text-left ${
                !filteredSeries 
                  ? 'bg-primary/20 text-primary dark:text-primary-dark' 
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <span className={`material-symbols-outlined ${!filteredSeries ? 'text-primary dark:text-primary-dark' : ''}`}>
                grid_view
              </span>
              <p className={`text-sm font-medium leading-normal ${!filteredSeries ? 'text-primary dark:text-primary-dark' : ''}`}>
                All Art
              </p>
            </button>
            
            <Link 
              href="/series" 
              className={`flex items-center gap-3 px-3 py-2 rounded-lg ${
                pathname === '/series' 
                  ? 'bg-primary/20' 
                  : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <span className={`material-symbols-outlined ${pathname === '/series' ? 'text-primary dark:text-primary-dark' : ''}`}>
                nature
              </span>
              <p className={`text-sm font-medium leading-normal ${pathname === '/series' ? 'text-primary dark:text-primary-dark' : ''}`}>
                Series Management
              </p>
            </Link>
            
            {seriesList.map((series) => (
              <div key={series.name} className="group relative">
                <button 
                  onClick={() => onSeriesFilter?.(series.name)}
                  className={`flex items-center gap-3 px-3 py-2 rounded-lg w-full text-left ${
                    filteredSeries === series.name
                      ? 'bg-primary/20 text-primary dark:text-primary-dark'
                      : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                    }`}
                  >
                    <span className={`material-symbols-outlined text-sm ${filteredSeries === series.name ? 'text-primary dark:text-primary-dark' : ''}`}>folder</span>
                    <p className={`text-sm font-medium leading-normal ${filteredSeries === series.name ? 'text-primary dark:text-primary-dark' : ''}`}>{series.name}</p>
                    <span className={`text-xs ml-auto ${filteredSeries === series.name ? 'text-primary/70 dark:text-primary-dark/70' : 'text-gray-400'}`}>({series.count})</span>
                </button>
                
                {/* Delete button - appears on hover */}
                {onDeleteSeries && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (window.confirm(`Delete series "${series.name}" and all its images? This action cannot be undone.`)) {
                        onDeleteSeries(series.name);
                      }
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/20"
                    title={`Delete series "${series.name}"`}
                  >
                    <span className="material-symbols-outlined text-sm text-red-600 dark:text-red-400">delete</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
        
        <button 
          onClick={onCreateSeries}
          className="flex min-w-[84px] max-w-[480px] cursor-pointer items-center justify-center overflow-hidden rounded-lg h-10 px-4 bg-primary text-white text-sm font-bold leading-normal tracking-[0.015em] w-full hover:bg-primary/90 transition-colors"
        >
          <span className="truncate">Create New Series</span>
        </button>
      </div>
    </aside>
  );
}
