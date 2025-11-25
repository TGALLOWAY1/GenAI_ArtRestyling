"use client";

import React, { useState, useRef } from "react";
import { Tag, Plus } from "lucide-react";
import TagsInput from "./TagsInput";

interface TagsPillProps {
  tags?: string[];
  onTagsChange: (tags: string[]) => void;
  className?: string;
}

export default function TagsPill({ tags = [], onTagsChange, className = "" }: TagsPillProps) {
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

  const handleTagsChange = async (newTags: string[]) => {
    await onTagsChange(newTags);
  };

  const handleClosePopover = () => {
    setShowPopover(false);
  };

  if (tags.length === 0) {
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
          <Plus className="w-3 h-3" />
          Add tags
        </div>
        
        {showPopover && (
          <>
            <div 
              className="fixed inset-0 z-40" 
              onClick={handleClosePopover}
            />
            <div
              className="fixed z-50 bg-white border border-gray-200 rounded-md shadow-lg p-3 min-w-64"
              style={{
                top: popoverPosition.top,
                left: popoverPosition.left
              }}
            >
              <div className="text-xs text-gray-500 mb-2">Add tags to this image:</div>
              <TagsInput
                currentTags={tags}
                onTagsChange={handleTagsChange}
                placeholder="Type to add tags..."
              />
            </div>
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
        className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-green-100 text-green-800 rounded-full hover:bg-green-200 transition-colors cursor-pointer"
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleClick(e as any);
          }
        }}
      >
        <Tag className="w-3 h-3" />
        {tags.length} tag{tags.length !== 1 ? 's' : ''}
      </div>
      
      {showPopover && (
        <>
          <div 
            className="fixed inset-0 z-40" 
            onClick={handleClosePopover}
          />
          <div
            className="fixed z-50 bg-white border border-gray-200 rounded-md shadow-lg p-3 min-w-64"
            style={{
              top: popoverPosition.top,
              left: popoverPosition.left
            }}
          >
            <div className="text-xs text-gray-500 mb-2">Edit tags for this image:</div>
            <TagsInput
              currentTags={tags}
              onTagsChange={handleTagsChange}
              placeholder="Type to add tags..."
            />
          </div>
        </>
      )}
    </div>
  );
}
