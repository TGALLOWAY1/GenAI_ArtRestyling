"use client";

import React, { useState, useRef } from "react";
import { Edit3 } from "lucide-react";
import SeriesPopover from "./SeriesPopover";

interface SeriesPillProps {
  series?: string;
  onSeriesChange: (series_tags: string | null) => void;
  className?: string;
}

export default function SeriesPill({ series, onSeriesChange, className = "" }: SeriesPillProps) {
  const [showPopover, setShowPopover] = useState(false);
  const [popoverPosition, setPopoverPosition] = useState({ top: 0, left: 0 });
  const pillRef = useRef<HTMLDivElement>(null);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    
    if (pillRef.current) {
      const rect = pillRef.current.getBoundingClientRect();
      setPopoverPosition({
        top: rect.bottom + 4,
        left: rect.left
      });
    }
    
    setShowPopover(true);
  };

  const handleSeriesChange = async (newSeries_tags: string | null) => {
    await onSeriesChange(newSeries_tags);
  };

  const handleClosePopover = () => {
    setShowPopover(false);
  };

  if (!series) {
    return (
      <div className={`relative ${className}`}>
        <div
          ref={pillRef}
          onClick={handleClick}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs text-gray-500 hover:text-gray-700 border border-dashed border-gray-300 rounded-full hover:border-gray-400 transition-colors cursor-pointer"
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleClick(e as any);
            }
          }}
        >
          <Edit3 className="w-3 h-3" />
          Add to series
        </div>
        
        {showPopover && (
          <>
            <div 
              className="fixed inset-0 z-40" 
              onClick={handleClosePopover}
            />
            <SeriesPopover
              currentSeries={series}
              onSeriesChange={handleSeriesChange}
              onClose={handleClosePopover}
              position={popoverPosition}
            />
          </>
        )}
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <div
        ref={pillRef}
        onClick={handleClick}
        className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-100 text-blue-800 rounded-full hover:bg-blue-200 transition-colors cursor-pointer"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick(e as any);
          }
        }}
      >
        {series}
        <Edit3 className="w-3 h-3" />
      </div>
      
      {showPopover && (
        <>
          <div 
            className="fixed inset-0 z-40" 
            onClick={handleClosePopover}
          />
          <SeriesPopover
            currentSeries={series}
            onSeriesChange={handleSeriesChange}
            onClose={handleClosePopover}
            position={popoverPosition}
          />
        </>
      )}
    </div>
  );
}
