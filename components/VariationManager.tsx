// /components/VariationManager.tsx - Variation management controls
'use client';

import { useState, useCallback } from 'react';
import { VariationRec } from '@/lib/types';

interface VariationManagerProps {
  parentId: string;
  variations: VariationRec[];
  onVariationsChange: (variations: VariationRec[]) => void;
  onClearVariations: () => void;
  activeTab?: 'generated' | 'saved';
  onTabChange?: (tab: 'generated' | 'saved') => void;
}

export default function VariationManager({
  parentId,
  variations,
  onVariationsChange,
  onClearVariations,
  activeTab = 'generated',
  onTabChange
}: VariationManagerProps) {
  const [isClearing, setIsClearing] = useState(false);

  const tempVariations = variations.filter(v => !v.saved);
  const savedVariations = variations.filter(v => v.saved);

  const handleClearVariations = useCallback(async (clearSaved = false) => {
    if (!confirm(`Are you sure you want to clear ${clearSaved ? 'all' : 'unsaved'} variations?`)) {
      return;
    }

    setIsClearing(true);
    try {
      const response = await fetch('/api/variations/clear', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ parentId, clearSaved })
      });

      if (!response.ok) {
        throw new Error('Failed to clear variations');
      }

      const result = await response.json();
      console.log(`Cleared ${result.deletedCount} variations`);
      
      // Reload variations
      const variationsResponse = await fetch(`/api/variations?parentId=${parentId}&showSaved=true`);
      if (variationsResponse.ok) {
        const variationsData = await variationsResponse.json();
        onVariationsChange(variationsData.variations || []);
      }

      onClearVariations();
    } catch (error) {
      console.error('Error clearing variations:', error);
      alert('Failed to clear variations');
    } finally {
      setIsClearing(false);
    }
  }, [parentId, onVariationsChange, onClearVariations]);

  return (
    <div className="flex flex-col gap-3 p-4 bg-[var(--bg-secondary)] rounded-lg border border-[var(--border)]">
      {/* Tab Navigation */}
      <div className="flex border-b border-[var(--border)]">
        <button
          onClick={() => onTabChange?.('generated')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'generated'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-[var(--fg-400)] hover:text-[var(--fg-600)]'
          }`}
        >
          Generated ({tempVariations.length})
        </button>
        <button
          onClick={() => onTabChange?.('saved')}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'saved'
              ? 'border-blue-500 text-blue-600'
              : 'border-transparent text-[var(--fg-400)] hover:text-[var(--fg-600)]'
          }`}
        >
          Saved ({savedVariations.length})
        </button>
      </div>

      {/* Clear Actions */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => handleClearVariations(false)}
          disabled={isClearing || tempVariations.length === 0}
          className="px-3 py-2 text-sm font-medium text-white bg-orange-500 border border-orange-600 rounded-md hover:bg-orange-600 hover:border-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          title="Clear unsaved variations"
        >
          {isClearing ? 'Clearing...' : `Clear Temp (${tempVariations.length})`}
        </button>
        
        {savedVariations.length > 0 && (
          <button
            onClick={() => handleClearVariations(true)}
            disabled={isClearing}
            className="px-3 py-2 text-sm font-medium text-white bg-red-500 border border-red-600 rounded-md hover:bg-red-600 hover:border-red-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            title="Clear all variations (including saved)"
          >
            {isClearing ? 'Clearing...' : `Clear All (${variations.length})`}
          </button>
        )}
      </div>
    </div>
  );
}
