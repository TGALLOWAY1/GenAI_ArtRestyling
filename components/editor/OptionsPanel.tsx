'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import TransformPanel from './TransformPanel';
import type { EditParams } from '@/lib/types';

interface OptionsPanelProps {
  selectedTool?: string;
  threshold?: number; // 0-1 range for edge detection sensitivity
  noiseThreshold?: number; // 0-1 range for noise filtering
  onThresholdChange?: (value: number) => void;
  onNoiseThresholdChange?: (value: number) => void;
  colorPalette?: string[];
  onColorSelect?: (color: string) => void;
  // Transform mode props
  editParams?: EditParams;
  onEditParamsChange?: (params: EditParams) => void;
  imageWidth?: number;
  imageHeight?: number;
  onResetAll?: () => void;
}

export default function OptionsPanel({
  selectedTool = 'transform',
  threshold = 0.5, // Default to 50% sensitivity
  noiseThreshold = 0.5, // Default to 50% noise filtering
  onThresholdChange,
  onNoiseThresholdChange,
  colorPalette = [
    '#FF5733', '#33FF57', '#3357FF', '#FF33A1', 
    '#A133FF', '#FFFF33', '#33FFF3', '#FF9633'
  ],
  onColorSelect,
  editParams,
  onEditParamsChange,
  imageWidth = 1024,
  imageHeight = 1024,
  onResetAll
}: OptionsPanelProps) {
  const [selectedColor, setSelectedColor] = useState<string>('');

  const handleColorClick = (color: string) => {
    setSelectedColor(color);
    onColorSelect?.(color);
  };

  const handleCopyHex = () => {
    if (selectedColor) {
      navigator.clipboard.writeText(selectedColor);
      // Could add a toast notification here
    }
  };

  return (
    <div className="w-80 bg-[#f6f6f8] dark:bg-[#1a1a2e] border-l border-gray-200 dark:border-gray-700 flex flex-col">
      {/* Tool Options */}
      <div>
        <h2 className="text-gray-800 dark:text-white text-[22px] font-bold leading-tight tracking-[-0.015em] px-4 pb-3 pt-5">
          Tool Options
        </h2>
        
        {selectedTool === 'transform' && editParams && onEditParamsChange && (
          <TransformPanel
            editParams={editParams}
            onEditParamsChange={onEditParamsChange}
            imageWidth={imageWidth}
            imageHeight={imageHeight}
            onResetAll={onResetAll}
          />
        )}

        {selectedTool === 'edge-detection' && (
          <div className="@container p-4">
            <div className="relative flex w-full flex-col items-start justify-between gap-3">
              <div className="flex w-full shrink-[3] items-center justify-between">
                <div className="flex flex-col">
                  <p className="text-gray-800 dark:text-white text-base font-medium leading-normal">
                    Edge Sensitivity
                  </p>
                  <p className="text-gray-500 dark:text-gray-400 text-xs leading-normal">
                    Lower = main outlines only, Higher = includes fine details
                  </p>
                </div>
                <p className="text-gray-600 dark:text-gray-300 text-sm font-normal leading-normal">
                  {Math.round(threshold * 100)}%
                </p>
              </div>
              <div className="flex h-6 w-full items-center">
                <div className="relative w-full">
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={threshold}
                    onChange={(e) => {
                      console.log('Edge sensitivity changed to:', parseFloat(e.target.value));
                      onThresholdChange?.(parseFloat(e.target.value));
                    }}
                    className="w-full h-2 bg-gray-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer"
                    style={{
                      background: `linear-gradient(to right, #1919e6 0%, #1919e6 ${threshold * 100}%, #e5e7eb ${threshold * 100}%, #e5e7eb 100%)`
                    }}
                  />
                </div>
              </div>
            </div>
            
            {/* Noise Threshold Slider */}
            <div className="@container p-4 pt-0">
              <div className="relative flex w-full flex-col items-start justify-between gap-3">
                <div className="flex w-full shrink-[3] items-center justify-between">
                  <div className="flex flex-col">
                    <p className="text-gray-800 dark:text-white text-base font-medium leading-normal">
                      Noise Filter
                    </p>
                    <p className="text-gray-500 dark:text-gray-400 text-xs leading-normal">
                      Higher = removes more small segments
                    </p>
                  </div>
                  <p className="text-gray-600 dark:text-gray-300 text-sm font-normal leading-normal">
                    {Math.round(noiseThreshold * 100)}%
                  </p>
                </div>
                <div className="flex h-6 w-full items-center">
                  <div className="relative w-full">
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.01"
                      value={noiseThreshold}
                      onChange={(e) => {
                        console.log('Noise threshold changed to:', parseFloat(e.target.value));
                        onNoiseThresholdChange?.(parseFloat(e.target.value));
                      }}
                      className="w-full h-2 bg-gray-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer"
                      style={{
                        background: `linear-gradient(to right, #1919e6 0%, #1919e6 ${noiseThreshold * 100}%, #e5e7eb ${noiseThreshold * 100}%, #e5e7eb 100%)`
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {selectedTool === 'crop' && (
          <div className="p-4">
            <p className="text-gray-600 dark:text-gray-300 text-sm">
              Click and drag on the image to select crop area
            </p>
          </div>
        )}

        {selectedTool === 'rotate' && (
          <div className="p-4">
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1">
                <span className="material-symbols-outlined text-sm">rotate_left</span>
                -90°
              </Button>
              <Button variant="outline" size="sm" className="flex-1">
                <span className="material-symbols-outlined text-sm">rotate_right</span>
                +90°
              </Button>
            </div>
          </div>
        )}

        {selectedTool === 'tilt-skew' && (
          <div className="p-4">
            <p className="text-gray-600 dark:text-gray-300 text-sm">
              Adjust tilt and skew parameters
            </p>
          </div>
        )}
      </div>

      {/* Color Palette */}
      <div className="border-t border-gray-200 dark:border-gray-700 mt-4">
        <h2 className="text-gray-800 dark:text-white text-[22px] font-bold leading-tight tracking-[-0.015em] px-4 pb-3 pt-5">
          Color Palette
        </h2>
        
        <div className="p-4 grid grid-cols-5 gap-3">
          {colorPalette.map((color, index) => (
            <button
              key={index}
              onClick={() => handleColorClick(color)}
              className={`w-10 h-10 rounded-full transition-all ${
                selectedColor === color
                  ? 'ring-2 ring-primary ring-offset-2 dark:ring-offset-gray-800'
                  : 'hover:scale-110'
              }`}
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>
        
        <div className="px-4 mt-2">
          <Button
            onClick={handleCopyHex}
            disabled={!selectedColor}
            className="w-full py-2 px-4 bg-primary text-white rounded-md text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
          >
            Copy HEX
          </Button>
        </div>
      </div>
    </div>
  );
}
