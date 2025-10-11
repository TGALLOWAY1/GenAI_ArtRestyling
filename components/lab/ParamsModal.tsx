"use client";

import React from 'react';
import Image from 'next/image';
import { VariationRec } from '@/lib/types';
import { mediaUrl } from '@/lib/media-client';

interface ParamsModalProps {
  variation: VariationRec;
  onClose: () => void;
  onSave: () => void;
  onDelete: () => void;
  onRegenerate: () => void;
}

export default function ParamsModal({ 
  variation, 
  onClose, 
  onSave, 
  onDelete, 
  onRegenerate 
}: ParamsModalProps) {
  const formatValue = (value: any): string => {
    if (typeof value === 'number') {
      return value.toFixed(2);
    }
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }
    if (Array.isArray(value)) {
      return value.length > 0 ? value.join(', ') : 'None';
    }
    if (typeof value === 'object' && value !== null) {
      return JSON.stringify(value, null, 2);
    }
    return String(value || 'Not set');
  };

  const paramGroups = [
    {
      title: 'Prompt',
      params: [
        { label: 'Prompt', value: variation.prompt },
        { label: 'Negative Prompt', value: variation.negative_prompt || 'None' }
      ]
    },
    {
      title: 'Sampler',
      params: [
        { label: 'Sampler', value: variation.sampler },
        { label: 'Steps', value: variation.steps },
        { label: 'CFG Scale', value: variation.guidance_scale },
        { label: 'Denoise Strength', value: variation.denoise_strength },
        { label: 'Seed', value: variation.seed }
      ]
    },
    {
      title: 'Dimensions',
      params: [
        { label: 'Width', value: variation.width_used },
        { label: 'Height', value: variation.height_used }
      ]
    },
    {
      title: 'Style Control',
      params: [
        { label: 'IP Adapter Weight', value: variation.ip_adapter_weight },
        { label: 'CLIP Skip', value: variation.clip_skip },
        { label: 'ControlNet Type', value: variation.controlnet?.type },
        { label: 'ControlNet Weight', value: variation.controlnet?.weight }
      ]
    },
    {
      title: 'LoRAs',
      params: [
        { label: 'LoRAs', value: variation.loras }
      ]
    },
    {
      title: 'Upscaler',
      params: [
        { label: 'Upscaler', value: variation.upscaler }
      ]
    }
  ];

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">
            Variation Parameters
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <div className="overflow-y-auto max-h-[calc(90vh-140px)]">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-6">
            {/* Image */}
            <div className="space-y-4">
              <div className="relative aspect-square bg-gray-200 rounded-lg overflow-hidden">
                <Image
                  src={mediaUrl(variation.path)}
                  alt={`Variation ${variation.id}`}
                  fill
                  className="object-cover"
                  sizes="(max-width: 768px) 100vw, 50vw"
                />
              </div>
              
              {/* Metadata */}
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                <div className="text-sm">
                  <span className="font-medium">ID:</span> {variation.id}
                </div>
                <div className="text-sm">
                  <span className="font-medium">Created:</span> {new Date(variation.createdAt).toLocaleString()}
                </div>
                <div className="text-sm">
                  <span className="font-medium">Status:</span> {variation.saved ? 'Saved' : 'Draft'}
                </div>
                {variation.experimentId && (
                  <div className="text-sm">
                    <span className="font-medium">Experiment:</span> {variation.experimentId}
                  </div>
                )}
              </div>
            </div>

            {/* Parameters */}
            <div className="space-y-6">
              {paramGroups.map((group, groupIndex) => (
                <div key={groupIndex} className="bg-gray-50 rounded-lg p-4">
                  <h3 className="font-medium text-gray-900 mb-3">{group.title}</h3>
                  <div className="space-y-2">
                    {group.params.map((param, paramIndex) => (
                      <div key={paramIndex} className="flex justify-between text-sm">
                        <span className="text-gray-600">{param.label}:</span>
                        <span className="text-gray-900 font-mono text-xs max-w-xs truncate" title={formatValue(param.value)}>
                          {formatValue(param.value)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between p-6 border-t bg-gray-50">
          <div className="flex space-x-2">
            <button
              onClick={onSave}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
            >
              {variation.saved ? 'Unsave' : 'Save'}
            </button>
            <button
              onClick={onRegenerate}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Generate More Like This
            </button>
          </div>
          
          <div className="flex space-x-2">
            <button
              onClick={onDelete}
              className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
            >
              Delete
            </button>
            <button
              onClick={onClose}
              className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
