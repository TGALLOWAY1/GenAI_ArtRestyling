'use client';

import { useState } from 'react';
import { PaletteColor } from '@/lib/types';

interface PaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  palette: { colors: PaletteColor[]; meta: any } | null;
  imageId: string;
  isLoading?: boolean;
}

export default function PaletteModal({ isOpen, onClose, palette, imageId, isLoading }: PaletteModalProps) {
  const [copiedColor, setCopiedColor] = useState<string | null>(null);
  const [exportFormat, setExportFormat] = useState<'json' | 'css'>('json');

  if (!isOpen) return null;

  const copyToClipboard = async (text: string, color: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedColor(color);
      setTimeout(() => setCopiedColor(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const exportPalette = async () => {
    if (!palette) return;

    try {
      const response = await fetch('/api/palette/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          palette,
          format: exportFormat,
          filename: `palette_${imageId}_${Date.now()}.${exportFormat}`
        })
      });

      const result = await response.json();
      if (result.success) {
        // Create download link
        const link = document.createElement('a');
        link.href = result.downloadUrl;
        link.download = result.filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            Color Palette
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              <span className="ml-3 text-gray-600 dark:text-gray-400">Extracting palette...</span>
            </div>
          ) : palette ? (
            <div className="space-y-6">
              {/* Palette Info */}
              <div className="text-sm text-gray-600 dark:text-gray-400">
                <p>Algorithm: {palette.meta.algo}</p>
                <p>Colors: {palette.colors.length}</p>
                <p>Space: {palette.meta.space}</p>
              </div>

              {/* Color Swatches */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                {palette.colors.map((color, index) => (
                  <div
                    key={index}
                    className="group relative bg-white dark:bg-gray-700 rounded-lg p-3 border border-gray-200 dark:border-gray-600 hover:shadow-md transition-shadow"
                  >
                    <div
                      className="w-full h-16 rounded-md mb-2 border border-gray-200 dark:border-gray-600"
                      style={{ backgroundColor: color.hex }}
                    />
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-gray-600 dark:text-gray-400">
                          {color.hex}
                        </span>
                        <span className="text-xs text-gray-500 dark:text-gray-500">
                          {color.pct.toFixed(1)}%
                        </span>
                      </div>
                      <div className="text-xs text-gray-500 dark:text-gray-500 font-mono">
                        rgb({color.rgb[0]}, {color.rgb[1]}, {color.rgb[2]})
                      </div>
                    </div>

                    {/* Copy buttons */}
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex gap-1">
                        <button
                          onClick={() => copyToClipboard(color.hex, color.hex)}
                          className="p-1 bg-white dark:bg-gray-600 rounded shadow-sm hover:bg-gray-50 dark:hover:bg-gray-500"
                          title="Copy HEX"
                        >
                          <span className="material-symbols-outlined text-xs">content_copy</span>
                        </button>
                        <button
                          onClick={() => copyToClipboard(`rgb(${color.rgb[0]}, ${color.rgb[1]}, ${color.rgb[2]})`, color.hex)}
                          className="p-1 bg-white dark:bg-gray-600 rounded shadow-sm hover:bg-gray-50 dark:hover:bg-gray-500"
                          title="Copy RGB"
                        >
                          <span className="material-symbols-outlined text-xs">content_copy</span>
                        </button>
                      </div>
                    </div>

                    {/* Copy feedback */}
                    {copiedColor === color.hex && (
                      <div className="absolute top-2 left-2 bg-green-500 text-white text-xs px-2 py-1 rounded">
                        Copied!
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Export Options */}
              <div className="border-t border-gray-200 dark:border-gray-700 pt-6">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  Export Palette
                </h3>
                <div className="flex items-center gap-4">
                  <div className="flex gap-2">
                    <label className="flex items-center">
                      <input
                        type="radio"
                        value="json"
                        checked={exportFormat === 'json'}
                        onChange={(e) => setExportFormat(e.target.value as 'json')}
                        className="mr-2"
                      />
                      JSON
                    </label>
                    <label className="flex items-center">
                      <input
                        type="radio"
                        value="css"
                        checked={exportFormat === 'css'}
                        onChange={(e) => setExportFormat(e.target.value as 'css')}
                        className="mr-2"
                      />
                      CSS Variables
                    </label>
                  </div>
                  <button
                    onClick={exportPalette}
                    className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 transition-colors"
                  >
                    Export
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <p className="text-gray-500 dark:text-gray-400">No palette data available</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
