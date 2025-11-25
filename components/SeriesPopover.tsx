"use client";

import React, { useState, useEffect } from "react";
import { X, Plus, Check } from "lucide-react";

interface SeriesPopoverProps {
  currentSeries?: string;
  onSeriesChange: (series_tags: string | null) => void;
  onClose: () => void;
  position?: { top: number; left: number };
  className?: string;
}

export default function SeriesPopover({ 
  currentSeries, 
  onSeriesChange, 
  onClose,
  position = { top: 0, left: 0 },
  className = ""
}: SeriesPopoverProps) {
  const [seriesList, setSeriesList] = useState<Array<{ name: string; count: number }>>([]);
  const [inputValue, setInputValue] = useState(currentSeries || "");
  const [isLoading, setIsLoading] = useState(false);

  // Load series_tags list on mount
  useEffect(() => {
    const loadSeriesTags = async () => {
      try {
        const response = await fetch('/api/series');
        if (response.ok) {
          const data = await response.json();
          setSeriesList(data.series_tags || []);
        }
      } catch (error) {
        console.error('Failed to load series_tags:', error);
      }
    };
    
    loadSeriesTags();
  }, []);

  const handleSeriesSelect = async (series_tags: string | null) => {
    setIsLoading(true);
    try {
      await onSeriesChange(series_tags);
      onClose();
    } catch (error) {
      console.error('Failed to update series_tags:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedValue = inputValue.trim();
    
    if (trimmedValue === currentSeries) {
      onClose();
      return;
    }
    
    await handleSeriesSelect(trimmedValue || null);
  };

  const handleClearSeries = () => {
    handleSeriesSelect(null);
  };

  return (
    <div 
      className={`fixed z-50 bg-white border border-gray-200 rounded-lg shadow-lg p-4 min-w-64 max-w-80 ${className}`}
      style={{ top: position.top, left: position.left }}
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-900">Set Series</h3>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Enter series name..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            autoFocus
          />
        </div>

        {seriesList.length > 0 && (
          <div className="max-h-32 overflow-y-auto">
            <div className="text-xs text-gray-500 mb-2">Existing series:</div>
            {seriesList.map((series) => (
              <button
                key={series.name}
                type="button"
                onClick={() => handleSeriesSelect(series.name)}
                className="w-full text-left px-2 py-1 text-sm hover:bg-gray-100 rounded flex items-center justify-between"
                disabled={isLoading}
              >
                <span>{series.name}</span>
                <span className="text-xs text-gray-400">({series.count})</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isLoading}
            className="flex-1 bg-blue-600 text-white px-3 py-2 rounded-md text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Check className="w-4 h-4" />
                Set Series
              </>
            )}
          </button>
          
          {currentSeries && (
            <button
              type="button"
              onClick={handleClearSeries}
              disabled={isLoading}
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Clear
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
