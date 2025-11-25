"use client";

import React, { useState, useEffect } from "react";
import { X, FolderOpen, Check } from "lucide-react";

interface SeriesPopupProps {
  selectedIds: string[];
  onClose: () => void;
  onSeriesChange: (ids: string[], series_tags: string | null) => void;
}

export default function SeriesPopup({ selectedIds, onClose, onSeriesChange }: SeriesPopupProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [seriesOptions, setSeriesOptions] = useState<Array<{ name: string; count: number }>>([]);
  const [value, setValue] = useState<string>("");

  const handleSeriesChange = async (series_tags: string | null) => {
    setIsLoading(true);
    try {
      await onSeriesChange(selectedIds, series_tags);
      onClose();
    } catch (error) {
      console.error('Failed to update series_tags:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Load existing series suggestions
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/api/series');
        if (!res.ok) return;
        const data = await res.json();
        if (active) setSeriesOptions(Array.isArray(data?.series_tags) ? data.series_tags : []);
      } catch {}
    };
    load();
    return () => { active = false; };
  }, []);

  // Close popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.series-popup')) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose]);

  // Close popup on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <div className="series-popup bg-white rounded-lg shadow-xl p-6 min-w-96 max-w-md">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-blue-600" />
            <h3 className="text-lg font-semibold text-gray-900">
              Set Series
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4">
          <p className="text-sm text-gray-600">
            Assign a series to {selectedIds.length} selected image{selectedIds.length !== 1 ? 's' : ''}:
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const trimmed = value.trim();
            handleSeriesChange(trimmed ? trimmed : null);
          }}
          className="space-y-3"
        >
          <div>
            <input
              list="series-suggestions"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Series (type to create or pick existing)"
              className="w-full border rounded px-3 py-2 text-sm"
              autoFocus
            />
            <datalist id="series-suggestions">
              {seriesOptions.map((s) => (
                <option key={s.name} value={s.name} />
              ))}
            </datalist>
          </div>

          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => handleSeriesChange(null)}
              disabled={isLoading}
              className="px-3 py-2 text-sm text-gray-600 hover:text-gray-800 border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Clear
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="flex items-center gap-1 bg-blue-600 text-white px-3 py-2 rounded-md text-sm hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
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
          </div>
        </form>

        {isLoading && (
          <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
            <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            Updating series...
          </div>
        )}
      </div>
    </div>
  );
}
