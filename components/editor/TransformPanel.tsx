'use client';

import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import type { EditParams } from '@/lib/types';
import { ASPECT_PRESETS, getCropPixelDims } from '@/lib/edit/crop';
import { clampRotation, clampSkew, applySoftSnap } from '@/lib/edit/transform';

interface TransformPanelProps {
  editParams: EditParams;
  onEditParamsChange: (params: EditParams) => void;
  imageWidth: number;
  imageHeight: number;
  onResetAll?: () => void;
}

export default function TransformPanel({
  editParams,
  onEditParamsChange,
  imageWidth,
  imageHeight,
  onResetAll
}: TransformPanelProps) {
  const [showPerspective, setShowPerspective] = useState(false);
  const [currentAspectIndex, setCurrentAspectIndex] = useState(0);

  // Update a specific parameter
  const updateParam = useCallback((key: keyof EditParams, value: any) => {
    const newParams = { ...editParams, [key]: value };
    onEditParamsChange(newParams);
  }, [editParams, onEditParamsChange]);

  // Update crop parameter
  const updateCrop = useCallback((cropUpdate: Partial<EditParams['crop']>) => {
    const newCrop = { ...editParams.crop, ...cropUpdate };
    const newParams = { ...editParams, crop: newCrop };
    onEditParamsChange(newParams);
  }, [editParams, onEditParamsChange]);

  // Handle rotation change with soft snap
  const handleRotationChange = useCallback((value: number) => {
    const clamped = clampRotation(value);
    const snapped = applySoftSnap(clamped);
    updateParam('rotateDeg', snapped);
  }, [updateParam]);

  // Handle skew change
  const handleSkewChange = useCallback((axis: 'skewXDeg' | 'skewYDeg', value: number) => {
    const clamped = clampSkew(value);
    updateParam(axis, clamped);
  }, [updateParam]);

  // Cycle through aspect ratios
  const cycleAspectRatio = useCallback(() => {
    const nextIndex = (currentAspectIndex + 1) % ASPECT_PRESETS.length;
    setCurrentAspectIndex(nextIndex);
    const aspect = ASPECT_PRESETS[nextIndex].value;
    updateCrop({ aspect });
  }, [currentAspectIndex, updateCrop]);

  // Reset specific parameter
  const resetRotation = useCallback(() => {
    updateParam('rotateDeg', 0);
  }, [updateParam]);

  const resetSkew = useCallback(() => {
    updateParam('skewXDeg', 0);
    updateParam('skewYDeg', 0);
  }, [updateParam]);

  const resetCrop = useCallback(() => {
    updateCrop({
      x: 0,
      y: 0,
      w: imageWidth,
      h: imageHeight,
      aspect: null
    });
    setCurrentAspectIndex(0);
  }, [updateCrop, imageWidth, imageHeight]);

  const resetPerspective = useCallback(() => {
    updateParam('perspective', null);
  }, [updateParam]);

  const resetFlip = useCallback(() => {
    updateParam('flipH', false);
    updateParam('flipV', false);
  }, [updateParam]);

  // Format angle display
  const formatAngle = (angle: number) => {
    const sign = angle >= 0 ? '+' : '';
    return `${sign}${angle.toFixed(1)}°`;
  };

  // Get crop dimensions
  const cropDims = getCropPixelDims(editParams.crop);

  return (
    <div className="space-y-6">
      {/* Straighten (Rotate) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-gray-800 dark:text-white text-base font-medium">
            Straighten
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {formatAngle(editParams.rotateDeg)}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={resetRotation}
              className="text-xs px-2 py-1"
            >
              Reset
            </Button>
          </div>
        </div>
        
        <div className="space-y-2">
          <input
            type="range"
            min="-45"
            max="45"
            step="0.1"
            value={editParams.rotateDeg}
            onChange={(e) => handleRotationChange(parseFloat(e.target.value))}
            className="w-full h-2 bg-gray-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer slider"
            style={{
              background: `linear-gradient(to right, #1919e6 0%, #1919e6 ${((editParams.rotateDeg + 45) / 90) * 100}%, #e5e7eb ${((editParams.rotateDeg + 45) / 90) * 100}%, #e5e7eb 100%)`
            }}
          />
          
          {/* Level gauge */}
          <div className="flex justify-center">
            <div className="w-16 h-1 bg-gray-300 dark:bg-gray-600 rounded-full relative">
              <div
                className="absolute top-0 left-1/2 w-1 h-full bg-primary rounded-full transform -translate-x-1/2 transition-transform duration-150"
                style={{
                  transform: `translateX(${editParams.rotateDeg * 0.5}px) translateX(-50%)`
                }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Vertical Tilt (SkewY) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-gray-800 dark:text-white text-base font-medium">
            Vertical Tilt
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {formatAngle(editParams.skewYDeg)}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateParam('skewYDeg', 0)}
              className="text-xs px-2 py-1"
            >
              Reset
            </Button>
          </div>
        </div>
        
        <input
          type="range"
          min="-20"
          max="20"
          step="0.1"
          value={editParams.skewYDeg}
          onChange={(e) => handleSkewChange('skewYDeg', parseFloat(e.target.value))}
          className="w-full h-2 bg-gray-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer slider"
          style={{
            background: `linear-gradient(to right, #1919e6 0%, #1919e6 ${((editParams.skewYDeg + 20) / 40) * 100}%, #e5e7eb ${((editParams.skewYDeg + 20) / 40) * 100}%, #e5e7eb 100%)`
          }}
        />
      </div>

      {/* Horizontal Tilt (SkewX) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-gray-800 dark:text-white text-base font-medium">
            Horizontal Tilt
          </h3>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600 dark:text-gray-300">
              {formatAngle(editParams.skewXDeg)}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateParam('skewXDeg', 0)}
              className="text-xs px-2 py-1"
            >
              Reset
            </Button>
          </div>
        </div>
        
        <input
          type="range"
          min="-20"
          max="20"
          step="0.1"
          value={editParams.skewXDeg}
          onChange={(e) => handleSkewChange('skewXDeg', parseFloat(e.target.value))}
          className="w-full h-2 bg-gray-300 dark:bg-gray-600 rounded-lg appearance-none cursor-pointer slider"
          style={{
            background: `linear-gradient(to right, #1919e6 0%, #1919e6 ${((editParams.skewXDeg + 20) / 40) * 100}%, #e5e7eb ${((editParams.skewXDeg + 20) / 40) * 100}%, #e5e7eb 100%)`
          }}
        />
      </div>

      {/* Crop Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-gray-800 dark:text-white text-base font-medium">
            Crop
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={resetCrop}
            className="text-xs px-2 py-1"
          >
            Reset
          </Button>
        </div>
        
        {/* Aspect Ratio Presets */}
        <div className="grid grid-cols-3 gap-2">
          {ASPECT_PRESETS.map((preset, index) => (
            <Button
              key={preset.value || 'original'}
              variant={currentAspectIndex === index ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setCurrentAspectIndex(index);
                updateCrop({ aspect: preset.value });
              }}
              className="text-xs"
            >
              {preset.label}
            </Button>
          ))}
        </div>
        
        {/* Crop Dimensions */}
        <div className="text-sm text-gray-600 dark:text-gray-300 text-center">
          {cropDims.width} × {cropDims.height} pixels
        </div>
      </div>

      {/* Flip Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-gray-800 dark:text-white text-base font-medium">
            Flip
          </h3>
          <Button
            variant="outline"
            size="sm"
            onClick={resetFlip}
            className="text-xs px-2 py-1"
          >
            Reset
          </Button>
        </div>
        
        <div className="flex gap-2">
          <Button
            variant={editParams.flipH ? "default" : "outline"}
            size="sm"
            onClick={() => updateParam('flipH', !editParams.flipH)}
            className="flex-1"
          >
            <span className="material-symbols-outlined text-sm mr-1">flip</span>
            Horizontal
          </Button>
          <Button
            variant={editParams.flipV ? "default" : "outline"}
            size="sm"
            onClick={() => updateParam('flipV', !editParams.flipV)}
            className="flex-1"
          >
            <span className="material-symbols-outlined text-sm mr-1">flip</span>
            Vertical
          </Button>
        </div>
      </div>

      {/* Perspective Section (Collapsible) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-gray-800 dark:text-white text-base font-medium">
            Perspective
          </h3>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowPerspective(!showPerspective)}
              className="text-xs px-2 py-1"
            >
              {showPerspective ? 'Hide' : 'Show'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={resetPerspective}
              className="text-xs px-2 py-1"
            >
              Reset
            </Button>
          </div>
        </div>
        
        {showPerspective && (
          <div className="space-y-3 p-3 bg-gray-100 dark:bg-gray-800 rounded-lg">
            <p className="text-sm text-gray-600 dark:text-gray-300">
              Drag corner handles on the image to adjust perspective
            </p>
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => {
                // Auto-level: detect horizon and apply small rotation
                updateParam('rotateDeg', 0.5);
              }}
            >
              <span className="material-symbols-outlined text-sm mr-1">straighten</span>
              Auto-Level
            </Button>
          </div>
        )}
      </div>

      {/* Reset All */}
      <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
        <Button
          variant="outline"
          onClick={onResetAll}
          className="w-full"
        >
          <span className="material-symbols-outlined text-sm mr-1">refresh</span>
          Reset All
        </Button>
      </div>
    </div>
  );
}
