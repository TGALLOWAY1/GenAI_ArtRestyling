"use client";

import React, { useState } from "react";
import { X, Tag } from "lucide-react";

interface TagModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedIds: string[];
  onTagsChange: (tags: string[], action: 'overwrite') => Promise<void>;
  title?: string;
}

export default function TagModal({ 
  isOpen, 
  onClose, 
  selectedIds, 
  onTagsChange,
  title = "Set tag for selected images"
}: TagModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [currentTag, setCurrentTag] = useState<string>('');
  const [existingTag, setExistingTag] = useState<string>('');

  // Load existing tag when modal opens
  React.useEffect(() => {
    if (isOpen && selectedIds.length > 0) {
      const loadExistingTag = async () => {
        try {
          const response = await fetch('/api/images');
          if (response.ok) {
            const data = await response.json();
            const allItems = [...data.originals, ...data.variations, ...(data.blends || []), ...(data.interps || [])];
            
            // Get the first tag from the first selected item (assuming single tag per image)
            const firstItem = allItems.find(item => selectedIds.includes(item.id));
            const firstTag = firstItem?.tags?.[0] || '';
            
            setExistingTag(firstTag);
            setCurrentTag(firstTag);
          }
        } catch (error) {
          console.error('Failed to load existing tag:', error);
        }
      };
      
      loadExistingTag();
    }
  }, [isOpen, selectedIds]);

  if (!isOpen) return null;

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      // Always use overwrite action for single tag replacement
      await onTagsChange([currentTag], 'overwrite');
      onClose();
    } catch (error) {
      console.error('Failed to update tag:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleClear = () => {
    setCurrentTag('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div 
        className="fixed inset-0 bg-black bg-opacity-50" 
        onClick={onClose}
      />
      
      <div className="relative bg-white rounded-lg shadow-xl p-6 w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <Tag className="w-5 h-5" />
            {title}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mb-4">
          <p className="text-sm text-gray-600 mb-3">
            {selectedIds.length} image{selectedIds.length !== 1 ? 's' : ''} selected
          </p>
          
          {existingTag && (
            <div className="mb-3">
              <p className="text-xs text-gray-500 mb-2">Current tag:</p>
              <div className="px-3 py-2 bg-gray-100 rounded-md text-sm">
                {existingTag}
              </div>
            </div>
          )}
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            New tag:
          </label>
          <input
            type="text"
            value={currentTag}
            onChange={(e) => setCurrentTag(e.target.value)}
            placeholder="Enter a tag name..."
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            autoFocus
          />
        </div>

        <div className="flex justify-between gap-2">
          <button
            onClick={handleClear}
            disabled={isLoading || !currentTag}
            className="px-4 py-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md hover:bg-red-100 disabled:opacity-50 disabled:cursor-not-allowed disabled:text-gray-400 disabled:bg-gray-50 disabled:border-gray-200"
          >
            Clear Tag
          </button>
          
          <div className="flex gap-2">
            <button
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm text-gray-800 bg-white border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:text-gray-400"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isLoading}
              className="px-4 py-2 text-sm text-white bg-blue-600 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? 'Saving...' : 'Save Tag'}
            </button>
          </div>
        </div>

        {isLoading && (
          <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center rounded-lg">
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <div className="w-4 h-4 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
              Updating tag...
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
