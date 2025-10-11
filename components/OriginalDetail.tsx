"use client";

import { useState, useCallback } from 'react';
import { ImageRec, VariationRec, Params } from '@/lib/types';
import VariationCard from './VariationCard';
import GeneratePanel from './GeneratePanel';
import BlendLaunchButton from './blend/BlendLaunchButton';
import { ButtonGuide } from '@/components/ui/ButtonGuide';
import { HELP } from '@/lib/ui/buttonHelp';

interface OriginalDetailProps {
  original: ImageRec;
  variations: VariationRec[];
  onVariationSave?: (variation: VariationRec) => void;
  onVariationDelete?: (variationId: string) => void;
  onSaveAsPreset?: (variation: VariationRec) => void;
  onGenerate?: (params: Params) => void;
  onClose?: () => void;
  showCompare?: boolean;
  onCompare?: (variation: VariationRec) => void;
}

type TabType = 'variations' | 'params' | 'generate';

export default function OriginalDetail({
  original,
  variations,
  onVariationSave,
  onVariationDelete,
  onSaveAsPreset,
  onGenerate,
  onClose,
  showCompare = false,
  onCompare
}: OriginalDetailProps) {
  const [activeTab, setActiveTab] = useState<TabType>('variations');
  const [selectedVariation, setSelectedVariation] = useState<VariationRec | null>(null);

  const handleVariationSave = useCallback(async (variation: VariationRec) => {
    try {
      const response = await fetch(`/api/variations/${variation.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          params: { ...variation.params, saved: !variation.saved } 
        })
      });

      if (response.ok) {
        const updated = await response.json();
        onVariationSave?.(updated);
      }
    } catch (error) {
      console.error('Failed to save variation:', error);
    }
  }, [onVariationSave]);

  const handleVariationDelete = useCallback(async (variationId: string) => {
    if (!confirm('Are you sure you want to delete this variation?')) {
      return;
    }

    try {
      const response = await fetch(`/api/variations/${variationId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        onVariationDelete?.(variationId);
      }
    } catch (error) {
      console.error('Failed to delete variation:', error);
    }
  }, [onVariationDelete]);

  const handleGenerateMore = useCallback((variation: VariationRec) => {
    setSelectedVariation(variation);
    setActiveTab('generate');
  }, []);

  const handleVariationBlend = useCallback((variationId: string) => {
    // Navigate to blend mode with the variation as source
    window.open(`/lab?mode=blend&a=${encodeURIComponent(variationId)}&b=`, '_blank');
  }, []);

  const handleUpdateDefaults = useCallback(async (params: Params) => {
    try {
      const response = await fetch('/api/presets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          presets: {
            '__default__': {
              name: 'Default',
              description: 'Default parameters',
              prompt: params.prompt || 'same art style, different composition',
              negative_prompt: params.negative_prompt || 'text, watermark, signature',
              denoise_strength: params.denoise_strength || 0.6,
              guidance_scale: params.guidance_scale || 2.5,
              stepsDraft: params.steps || 4,
              stepsRefine: 24,
              ip_weight: params.ip_weight || 0.8,
              ip_adapter_style_weight: params.ip_adapter_style_weight || 0.8,
              ip_adapter_color_weight: params.ip_adapter_color_weight || 0.8,
              controlnet: {
                enabled: params.use_controlnet || false,
                type: params.controlnet_type || 'lineart',
                weight: params.controlnet_weight || 0.5
              }
            }
          },
          applyToDefault: '__default__'
        })
      });

      if (response.ok) {
        alert('Default parameters updated successfully!');
      }
    } catch (error) {
      console.error('Failed to update defaults:', error);
      alert('Failed to update default parameters');
    }
  }, []);

  const savedVariations = variations.filter(v => v.saved);
  const favoriteVariation = savedVariations[0] || null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg max-w-6xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="p-6 border-b bg-gray-50">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-semibold text-gray-900">
                {original.id}
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                {original.width} × {original.height} • {variations.length} variations
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-500 hover:text-gray-700 text-2xl"
            >
              ×
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b">
          <div className="flex">
            {[
              { key: 'variations', label: `Variations (${variations.length})` },
              { key: 'params', label: `Params (${savedVariations.length})` },
              { key: 'generate', label: 'Generate' }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as TabType)}
                className={`px-6 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          {activeTab === 'variations' && (
            <div>
              {variations.length === 0 ? (
                <div className="text-center py-12">
                  <div className="text-gray-500 text-lg mb-4">No variations yet</div>
                  <button
                    onClick={() => setActiveTab('generate')}
                    className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    Generate Variations
                  </button>
                </div>
              ) : (
                <div>
                  {/* Button Guide for mobile/touch users */}
                  <div className="mb-4">
                    <ButtonGuide actions={{
                      viewDetails: HELP.viewDetails,
                      save: HELP.save,
                      saveAsPreset: onSaveAsPreset ? HELP.saveAsPreset : undefined,
                      viewParams: HELP.viewParams,
                      blend: HELP.blend,
                      moreLikeThis: HELP.moreLikeThis,
                      compare: onCompare ? HELP.compare : undefined,
                      delete: HELP.delete,
                    }} />
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {variations.map((variation) => (
                      <VariationCard
                        key={variation.id}
                        variation={variation}
                        original={original}
                        onSave={() => handleVariationSave(variation)}
                        onDelete={() => handleVariationDelete(variation.id)}
                        onSaveAsPreset={onSaveAsPreset}
                        onGenerateMore={() => handleGenerateMore(variation)}
                        onCompare={onCompare}
                        showCompare={showCompare}
                        onBlend={handleVariationBlend}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'params' && (
            <div>
              {!favoriteVariation ? (
                <div className="text-center py-12">
                  <div className="text-gray-500 text-lg mb-4">No saved variations</div>
                  <p className="text-gray-400 text-sm">
                    Save some variations to view and edit their parameters
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <h3 className="text-lg font-medium text-gray-900 mb-4">
                      Favorite Variation Parameters
                    </h3>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Prompt
                        </label>
                        <textarea
                          value={favoriteVariation.params.prompt || ''}
                          readOnly
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-sm"
                          rows={3}
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Negative Prompt
                        </label>
                        <textarea
                          value={favoriteVariation.params.negative_prompt || ''}
                          readOnly
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-sm"
                          rows={3}
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Denoise Strength
                        </label>
                        <input
                          type="number"
                          value={favoriteVariation.params.denoise_strength || 0}
                          readOnly
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-sm"
                          step="0.01"
                          min="0"
                          max="1"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Guidance Scale
                        </label>
                        <input
                          type="number"
                          value={favoriteVariation.params.guidance_scale || 0}
                          readOnly
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-sm"
                          step="0.1"
                          min="0"
                          max="20"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          IP Weight
                        </label>
                        <input
                          type="number"
                          value={favoriteVariation.params.ip_weight || 0}
                          readOnly
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-sm"
                          step="0.01"
                          min="0"
                          max="1"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Steps
                        </label>
                        <input
                          type="number"
                          value={favoriteVariation.params.steps || 0}
                          readOnly
                          className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-100 text-sm"
                          min="1"
                          max="100"
                        />
                      </div>
                    </div>
                    
                    <div className="mt-6">
                      <button
                        onClick={() => handleUpdateDefaults(favoriteVariation.params)}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        Update Defaults
                      </button>
                      <p className="text-xs text-gray-500 mt-2">
                        This will update the default parameters used for new generations
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'generate' && (
            <div className="space-y-6">
              {/* Blend Section */}
              <div className="bg-purple-50 p-6 rounded-lg border border-purple-200">
                <h3 className="text-lg font-semibold text-purple-900 mb-4">
                  🔀 Blend with Another Image
                </h3>
                <p className="text-purple-700 mb-4">
                  Create crossfade blends between this original image and any other image in your collection.
                </p>
                <BlendLaunchButton 
                  sourceId={original.id}
                  className="btn btn-primary w-full"
                >
                  🔀 Blend with Another Image
                </BlendLaunchButton>
              </div>
              
              {/* Generate Section */}
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  🎨 Generate Variations
                </h3>
                <GeneratePanel
                  original={original}
                  initialParams={selectedVariation?.params}
                  onGenerate={onGenerate}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}