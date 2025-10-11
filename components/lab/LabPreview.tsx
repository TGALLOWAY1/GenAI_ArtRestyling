"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import { ImageRec, VariationRec } from '@/lib/types';
import { mediaUrl } from '@/lib/media-client';
import VariationCard from '../VariationCard';
import ParamsModal from './ParamsModal';

const BC_NAME = "gallery-updates";

interface LabPreviewProps {
  selectedImage: ImageRec | null;
  variations: VariationRec[];
  onVariationAction: (action: string, variation: VariationRec) => void;
  onSaveAsPreset?: (variation: VariationRec) => void;
  setVariations?: (variations: VariationRec[] | ((prev: VariationRec[]) => VariationRec[])) => void;
}

export default function LabPreview({ selectedImage, variations, onVariationAction, onSaveAsPreset, setVariations }: LabPreviewProps) {
  const [imageError, setImageError] = useState(false);
  const [selectedVariation, setSelectedVariation] = useState<VariationRec | null>(null);
  const [showParamsModal, setShowParamsModal] = useState(false);

  // Reset image error when selected image changes
  useEffect(() => {
    setImageError(false);
  }, [selectedImage]);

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

  const handleImageError = () => {
    setImageError(true);
    console.error(`LabPreview: Image failed to load: ${selectedImage?.path}`);
  };

  const handleImageLoad = () => {
    setImageError(false);
  };

  const handleVariationClick = (variation: VariationRec) => {
    setSelectedVariation(variation);
    setShowParamsModal(true);
  };

  const handleRatingChange = async (variation: VariationRec, rating: number) => {
    try {
      const response = await fetch(`/api/variations`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: variation.id, rating })
      });
      
      if (response.ok) {
        // Update local state
        if (setVariations) {
          setVariations(prev => prev.map(v => 
            v.id === variation.id ? { ...v, rating } : v
          ));
        }
        
        // Dispatch event for other components
        window.dispatchEvent(new CustomEvent('variation:rated', {
          detail: { ...variation, rating }
        }));
      }
    } catch (error) {
      console.error('Failed to update rating:', error);
    }
  };

  const handleParamsModalAction = (action: string) => {
    if (selectedVariation) {
      onVariationAction(action, selectedVariation);
    }
    setShowParamsModal(false);
    setSelectedVariation(null);
  };

  const handleVariationBlend = (variationId: string) => {
    // Navigate to blend mode with the variation as source
    window.open(`/lab?mode=blend&a=${encodeURIComponent(variationId)}&b=`, '_blank');
  };

  if (!selectedImage) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Preview</h2>
        <div className="flex items-center justify-center h-64 text-gray-500">
          <div className="text-center">
            <div className="text-4xl mb-2">🖼️</div>
            <p>Select an image to preview</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-white rounded-lg shadow-sm p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Preview</h2>
        
        {/* Main Preview */}
        <div className="mb-6">
          <div className="relative aspect-square bg-gray-200 rounded-lg overflow-hidden">
            {imageError ? (
              <div className="w-full h-full flex items-center justify-center bg-gray-100 text-gray-400">
                <div className="text-center">
                  <div className="text-4xl mb-2">⚠️</div>
                  <div>Image failed to load</div>
                  <div className="text-sm opacity-75 mt-1">
                    {selectedImage.path.split('/').pop()}
                  </div>
                </div>
              </div>
            ) : (
              <Image
                src={mediaUrl(selectedImage.path)}
                alt={`Preview ${selectedImage.id}`}
                fill
                className="object-contain"
                onError={handleImageError}
                onLoad={handleImageLoad}
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            )}
          </div>
          
          {/* Image info */}
          <div className="mt-2 text-sm text-gray-600">
            <div className="font-medium">{selectedImage.path.split('/').pop()}</div>
            <div>{selectedImage.width} × {selectedImage.height}</div>
          </div>
        </div>

        {/* Variations Tray */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-lg font-medium text-gray-900">Variations</h3>
            <div className="text-sm text-gray-500">
              {variations.length} variation{variations.length !== 1 ? 's' : ''}
            </div>
          </div>
          
          {variations.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <div className="text-2xl mb-2">🎨</div>
              <p>No variations yet</p>
              <p className="text-sm">Generate variations to see them here</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 max-h-64 overflow-y-auto">
              {variations.map((variation) => (
                <div key={variation.id} className="space-y-2">
                  <div onClick={() => handleVariationClick(variation)} className="cursor-pointer">
                    <VariationCard
                      variation={variation}
                      onViewParams={handleVariationClick}
                      onSaveAsPreset={onSaveAsPreset}
                      showChips={true}
                      onBlend={handleVariationBlend}
                    />
                  </div>
                  
                  {/* Rating Controls */}
                  <div className="flex items-center justify-center space-x-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRatingChange(variation, star);
                        }}
                        className={`text-lg transition-colors ${
                          variation.rating && star <= variation.rating
                            ? 'text-yellow-400'
                            : 'text-gray-300 hover:text-yellow-300'
                        }`}
                      >
                        ★
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Params Modal */}
      {showParamsModal && selectedVariation && (
        <ParamsModal
          variation={selectedVariation}
          onClose={() => setShowParamsModal(false)}
          onSave={() => handleParamsModalAction('save')}
          onDelete={() => handleParamsModalAction('delete')}
          onRegenerate={() => handleParamsModalAction('regenerate')}
        />
      )}
    </>
  );
}
