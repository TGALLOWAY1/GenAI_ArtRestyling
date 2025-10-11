"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import { VariationRec } from '@/lib/types';
import { mediaUrl } from '@/lib/media-client';

interface ParamsModalProps {
  variation: VariationRec;
  onClose: () => void;
  onSave?: () => void;
  onDelete?: () => void;
  onRegenerate?: () => void;
  onCopyJSON?: () => void;
  onCopyCLI?: () => void;
  showActions?: boolean;
}

export default function ParamsModal({
  variation,
  onClose,
  onSave,
  onDelete,
  onRegenerate,
  onCopyJSON,
  onCopyCLI,
  showActions = true
}: ParamsModalProps) {
  const [copied, setCopied] = useState<string | null>(null);

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  const generateJSON = () => {
    const json = {
      prompt: variation.prompt,
      negative_prompt: variation.negative_prompt,
      params: variation.params,
      paramsHash: variation.paramsHash,
      seed: variation.seed,
      steps: variation.steps,
      guidance_scale: variation.guidance_scale,
      denoise_strength: variation.denoise_strength,
      width: variation.width_used || variation.width,
      height: variation.height_used || variation.height,
      ip_adapter_weight: variation.ip_adapter_weight,
      controlnet: variation.controlnet,
      loras: variation.loras,
      sampler: variation.sampler
    };
    return JSON.stringify(json, null, 2);
  };

  const generateCLI = () => {
    const params = variation.params;
    return `--prompt "${variation.prompt}" --negative-prompt "${variation.negative_prompt || ''}" --steps ${variation.steps || 20} --cfg ${variation.guidance_scale || 7} --denoise ${variation.denoise_strength || 0.5} --width ${variation.width_used || variation.width} --height ${variation.height_used || variation.height} --seed ${variation.seed || 'random'}`;
  };

  const formatValue = (value: any): string => {
    if (typeof value === 'object' && value !== null) {
      return JSON.stringify(value, null, 2);
    }
    return String(value);
  };

  const getParamValue = (key: string): any => {
    return variation.params?.[key] || variation[key as keyof VariationRec];
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Variation Parameters</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-120px)]">
          <div className="p-6 space-y-6">
            {/* Image Preview */}
            <div className="flex items-start space-x-6">
              <div className="flex-shrink-0">
                <div className="relative w-32 h-32 bg-gray-200 rounded-lg overflow-hidden">
                  <Image
                    src={mediaUrl(variation.path)}
                    alt="Variation preview"
                    fill
                    className="object-contain"
                    sizes="128px"
                  />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-lg font-medium text-gray-900 mb-2">Image Details</h3>
                <div className="space-y-1 text-sm text-gray-600">
                  <div><strong>ID:</strong> {variation.id}</div>
                  <div><strong>Size:</strong> {variation.width} × {variation.height}</div>
                  <div><strong>Created:</strong> {new Date(variation.createdAt).toLocaleString()}</div>
                  {variation.paramsHash && (
                    <div><strong>Params Hash:</strong> <code className="bg-gray-100 px-1 rounded">{variation.paramsHash}</code></div>
                  )}
                  <div><strong>Saved:</strong> {variation.saved ? 'Yes' : 'No'}</div>
                </div>
              </div>
            </div>

            {/* Prompts */}
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Prompts</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Positive Prompt</label>
                    <div className="bg-gray-50 p-3 rounded-lg text-sm">
                      {variation.prompt}
                    </div>
                  </div>
                  {variation.negative_prompt && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Negative Prompt</label>
                      <div className="bg-gray-50 p-3 rounded-lg text-sm">
                        {variation.negative_prompt}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Parameters */}
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-3">Parameters</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Sampler</label>
                    <div className="text-sm text-gray-900">{getParamValue('sampler') || 'dpmpp_2m'}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Steps</label>
                    <div className="text-sm text-gray-900">{getParamValue('steps') || variation.steps}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">CFG Scale</label>
                    <div className="text-sm text-gray-900">{getParamValue('guidance_scale') || variation.guidance_scale}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Denoise Strength</label>
                    <div className="text-sm text-gray-900">{getParamValue('denoise_strength') || variation.denoise_strength}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Seed</label>
                    <div className="text-sm text-gray-900">{getParamValue('seed') || variation.seed || 'random'}</div>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Size</label>
                    <div className="text-sm text-gray-900">{variation.width_used || variation.width} × {variation.height_used || variation.height}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">IP Adapter Weight</label>
                    <div className="text-sm text-gray-900">{getParamValue('ip_adapter_weight') || variation.ip_adapter_weight}</div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">ControlNet</label>
                    <div className="text-sm text-gray-900">
                      {variation.controlnet ? 
                        `${variation.controlnet.type} (${variation.controlnet.weight})` : 
                        'None'
                      }
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">LoRAs</label>
                    <div className="text-sm text-gray-900">
                      {variation.loras && variation.loras.length > 0 ? 
                        variation.loras.map(lora => `${lora.name} (${lora.weight})`).join(', ') :
                        'None'
                      }
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Raw Parameters */}
            {variation.params && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Raw Parameters</h3>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <pre className="text-xs text-gray-700 whitespace-pre-wrap overflow-x-auto">
                    {JSON.stringify(variation.params, null, 2)}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t bg-gray-50">
          <div className="flex space-x-2">
            <button
              onClick={() => copyToClipboard(generateJSON(), 'json')}
              className="px-3 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              {copied === 'json' ? 'Copied!' : 'Copy JSON'}
            </button>
            <button
              onClick={() => copyToClipboard(generateCLI(), 'cli')}
              className="px-3 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
            >
              {copied === 'cli' ? 'Copied!' : 'Copy CLI'}
            </button>
          </div>
          
          {showActions && (
            <div className="flex space-x-2">
              {onRegenerate && (
                <button
                  onClick={onRegenerate}
                  className="px-4 py-2 text-sm bg-purple-600 text-white rounded hover:bg-purple-700 transition-colors"
                >
                  Re-run
                </button>
              )}
              {onSave && (
                <button
                  onClick={onSave}
                  className="px-4 py-2 text-sm bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
                >
                  Save
                </button>
              )}
              {onDelete && (
                <button
                  onClick={onDelete}
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
                >
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
