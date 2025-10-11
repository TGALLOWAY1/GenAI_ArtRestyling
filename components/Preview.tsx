'use client';

// /components/Preview.tsx
// === CURSOR: PURPOSE === Shows the selected original and a tray of its variations
// To change text color, edit /styles/tokens.css (--fg-900)
// To change tray layout, edit <TrayGrid> below. Avoid touching data fetch.

import { ImageRec, VariationRec } from '@/lib/core';
import { mediaUrl } from '@/lib/media';
import VariationCard from './VariationCard';
import VariationManager from './VariationManager';
import { useEffect, useState } from 'react';

const BC_NAME = "gallery-updates";

interface PreviewProps {
  selectedImage?: ImageRec;
  variations: VariationRec[];
  onVariationSave?: (id: string, saved: boolean) => void;
  onVariationDelete?: (id: string) => void;
  onSaveAsPreset?: (variation: VariationRec) => void;
  setVariations?: (variations: VariationRec[] | ((prev: VariationRec[]) => VariationRec[])) => void;
}

// === CURSOR: SAFE EDIT ZONE — Tray layout only ===
function TrayGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {children}
    </div>
  );
}
// === END SAFE EDIT ZONE ===

export default function Preview({ 
  selectedImage, 
  variations, 
  onVariationSave,
  onVariationDelete,
  onSaveAsPreset,
  setVariations
}: PreviewProps) {
  const [activeTab, setActiveTab] = useState<'generated' | 'saved'>('generated');
  
  const selectedVariations = selectedImage 
    ? variations.filter(v => v.parentId === selectedImage.id)
    : [];

  const displayedVariations = activeTab === 'generated' 
    ? selectedVariations.filter(v => !v.saved)
    : selectedVariations.filter(v => v.saved);

  // Live sync for save/unsave events
  useEffect(() => {
    if (!setVariations) return;

    const onSaved = (e: CustomEvent<any>) => {
      const v = e.detail;
      if (!v?.id) return;
      
      // Update in-place if present in current variations
      setVariations(prev => {
        const idx = prev.findIndex(x => x.id === v.id);
        if (idx === -1) return prev; // not in current tray
        const next = [...prev]; 
        next[idx] = { ...next[idx], saved: v.saved };
        return next;
      });
    };

    const onBC = (msg: MessageEvent<any>) => {
      if (msg.data?.type === "variation:saved") {
        const v = msg.data.payload;
        onSaved({ detail: v } as any);
      }
    };

    window.addEventListener("variation:saved", onSaved as any);
    const bc = new BroadcastChannel(BC_NAME);
    bc.addEventListener("message", onBC);

    return () => {
      window.removeEventListener("variation:saved", onSaved as any);
      bc.removeEventListener("message", onBC);
      bc.close();
    };
  }, [setVariations]);

  const handleVariationBlend = (variationId: string) => {
    // Navigate to blend mode with the variation as source
    window.open(`/lab?mode=blend&a=${encodeURIComponent(variationId)}&b=`, '_blank');
  };

  return (
    <div className="h-full flex flex-col">
      {/* Main Preview Area */}
      <div className="flex-1 flex items-center justify-center bg-[var(--bg-secondary)]">
        {selectedImage ? (
          <div className="max-w-full max-h-full p-lg">
            <img
              src={mediaUrl(selectedImage.path)}
              alt={`Preview of ${selectedImage.id}`}
              className="max-w-full max-h-full object-contain rounded-lg shadow-lg"
              onLoad={() => {
                console.log('✅ Preview image loaded:', selectedImage.path, 'URL:', mediaUrl(selectedImage.path));
              }}
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                console.error('❌ Preview image failed:', selectedImage.path, 'URL:', mediaUrl(selectedImage.path), 'Current src:', target.src);
                target.src = '/placeholder.svg';
              }}
            />
          </div>
        ) : (
          <div className="text-center text-[var(--fg-400)]">
            <div className="text-6xl mb-md">🖼️</div>
            <p>Select an image to preview</p>
          </div>
        )}
      </div>

      {/* Variations Tray */}
      <div className="border-t border-[var(--border)] bg-[var(--bg-secondary)]">
        <div className="p-lg">
          <div className="flex items-center justify-between mb-md">
            <h3 className="text-lg font-semibold text-[var(--fg-900)]">
              Variations
              {selectedImage && (
                <span className="text-sm font-normal text-[var(--fg-400)] ml-sm">
                  ({displayedVariations.length} of {selectedVariations.length})
                </span>
              )}
            </h3>
          </div>

          {/* Variation Manager */}
          {selectedImage && selectedVariations.length > 0 && (
            <VariationManager
              parentId={selectedImage.id}
              variations={selectedVariations}
              onVariationsChange={(newVariations) => {
                if (setVariations) {
                  setVariations(prev => 
                    prev.filter(v => v.parentId !== selectedImage.id)
                       .concat(newVariations)
                  );
                }
              }}
              onClearVariations={() => {
                if (setVariations) {
                  setVariations(prev => prev.filter(v => v.parentId !== selectedImage.id));
                }
              }}
              activeTab={activeTab}
              onTabChange={setActiveTab}
            />
          )}

          {selectedImage ? (
            displayedVariations.length === 0 ? (
              <div className="text-center py-lg">
                <p className="text-[var(--fg-400)]">
                  {selectedVariations.length === 0 
                    ? "No variations yet" 
                    : activeTab === 'generated'
                      ? "No generated variations"
                      : "No saved variations"}
                </p>
                <p className="text-sm text-[var(--fg-300)] mt-sm">
                  {selectedVariations.length === 0 
                    ? "Generate some variations using the panel on the right"
                    : activeTab === 'generated'
                      ? "Generate new variations or switch to Saved tab"
                      : "Save some variations or switch to Generated tab"}
                </p>
              </div>
            ) : (
              <TrayGrid>
                {displayedVariations.map((variation) => (
                  <VariationCard
                    key={variation.id}
                    variation={variation}
                    onSave={onVariationSave}
                    onDelete={onVariationDelete}
                    onSaveAsPreset={onSaveAsPreset}
                    onBlend={handleVariationBlend}
                  />
                ))}
              </TrayGrid>
            )
          ) : (
            <div className="text-center py-lg">
              <p className="text-[var(--fg-400)]">Select an image to see its variations</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
