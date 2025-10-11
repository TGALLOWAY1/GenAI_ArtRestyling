"use client";

import React, { useState, useEffect } from 'react';
import { ImageRec } from '@/lib/types';
import BulkPresetGeneration from '../BulkPresetGeneration';

interface LabGenerateProps {
  selectedImage: ImageRec | null;
  onGenerate: (params: any) => void;
  onExperiment: (params: any) => void;
  onStop: () => void;
  isGenerating: boolean;
  progress?: {
    current: number;
    total: number;
    message: string;
  };
  onGenerationComplete?: () => void;
}

interface Preset {
  name: string;
  description: string;
  prompt: string;
  negative_prompt: string;
  denoise_strength: number;
  guidance_scale: number;
  steps: number;
  sampler: string;
  seed: string;
  width: number;
  height: number;
  ip_adapter_weight: number;
  clip_skip: number;
  controlnet: {
    type: string;
    weight: number;
  };
  loras: any[];
  upscaler: any;
}

const DEFAULT_PARAMS = {
  prompt: "highly detailed, clean linework, sharp silhouette, cohesive color palette, subtle rim light, studio lighting, stylized comic look, varnished finish",
  negative_prompt: "text, watermark, signature, logo, frame, border, extra fingers, extra limbs, deformed hands, lowres, blurry, grainy, jpeg artifacts, mutilated, disfigured, nsfw",
  denoise_strength: 0.55,
  guidance_scale: 5.5,
  steps: 22, // SDXL standard steps
  sampler: "dpmpp_2m_sde",
  seed: "random",
  width: 1024, // SDXL standard resolution
  height: 1024, // SDXL standard resolution
  ip_adapter_weight: 0.6,
  clip_skip: 1,
  controlnet: {
    type: "lineart",
    weight: 0.2
  },
  loras: [] as any[],
  upscaler: null
};

export default function LabGenerate({ 
  selectedImage, 
  onGenerate, 
  onExperiment, 
  onStop,
  isGenerating, 
  progress,
  onGenerationComplete
}: LabGenerateProps) {
  const [activeTab, setActiveTab] = useState<'single' | 'experiment' | 'bulk'>('single');
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const [presets, setPresets] = useState<Record<string, Preset>>({});
  const [selectedPreset, setSelectedPreset] = useState<string>('character-variation');
  const [learningMode, setLearningMode] = useState<boolean>(false);

  // Preset buckets for quick selection
  const PRESET_BUCKETS = {
    "style-preserving": {
      name: "Style-Preserving",
      description: "Keep style, change form",
      grid: {
        denoise_strength: [0.35, 0.45, 0.55],
        cfg_scale: [4.0, 5.5, 7.0],
        steps: [22, 28, 34],
        sampler: ["dpmpp_2m_sde", "euler_a"],
        seed: ["fixed:42", "fixed:1337", "random:2"],
        width: [1024],
        height: [1024],
        ip_adapter_weight: [0.6, 0.75],
        controlnet: {
          type: "lineart",
          weight: [0.0, 0.2]
        },
        loras: []
      }
    },
    "balanced": {
      name: "Balanced",
      description: "Moderate changes",
      grid: {
        denoise_strength: [0.6, 0.7],
        cfg_scale: [4.0, 5.5, 7.0],
        steps: [22, 28, 34],
        sampler: ["dpmpp_2m_sde", "euler_a"],
        seed: ["fixed:42", "fixed:1337", "random:2"],
        width: [1024],
        height: [1024],
        ip_adapter_weight: [0.45, 0.6],
        controlnet: {
          type: "lineart",
          weight: [0.2, 0.35]
        },
        loras: []
      }
    },
    "transforming": {
      name: "Transforming",
      description: "Major changes",
      grid: {
        denoise_strength: [0.8, 0.9],
        cfg_scale: [4.0, 5.5, 7.0],
        steps: [22, 28, 34],
        sampler: ["dpmpp_2m_sde", "euler_a"],
        seed: ["fixed:42", "fixed:1337", "random:2"],
        width: [1024],
        height: [1024],
        ip_adapter_weight: [0.25, 0.45],
        controlnet: {
          type: "lineart",
          weight: [0.0, 0.2]
        },
        loras: []
      }
    }
  };

  // Experiment-specific state with recommended values
  const [experimentParams, setExperimentParams] = useState({
    prompts: [
      "highly detailed, clean linework, sharp silhouette, cohesive color palette, subtle rim light, studio lighting, stylized comic look, varnished finish",
      "new character concept: warrior, distinct silhouette, iconic accessories, pose dynamic, expressive face",
      "new character concept: mage, distinct silhouette, iconic accessories, pose neutral, expressive face"
    ],
    negative_prompt: "text, watermark, signature, logo, frame, border, extra fingers, extra limbs, deformed hands, lowres, blurry, grainy, jpeg artifacts, mutilated, disfigured, nsfw",
    grid: {
      denoise_strength: [0.35, 0.45, 0.55],
      cfg_scale: [4.0, 5.5, 7.0],
      steps: [22, 28, 34],
      sampler: ["dpmpp_2m_sde", "euler_a"],
      seed: ["fixed:42", "fixed:1337", "random:2"],
      width: [1024],
      height: [1024],
      ip_adapter_weight: [0.75, 0.6, 0.45, 0.3],
      controlnet: {
        type: "lineart",
        weight: [0.0, 0.2, 0.35]
      },
      loras: []
    },
    maxConcurrency: 2
  });

  // Load presets
  useEffect(() => {
    const loadPresets = async () => {
      try {
        const response = await fetch('/api/presets');
        if (response.ok) {
          const presetsData = await response.json();
          setPresets(presetsData);
        }
      } catch (error) {
        console.error('Failed to load presets:', error);
      }
    };
    loadPresets();
  }, []);

  // Load learning mode state
  useEffect(() => {
    const loadLearningMode = async () => {
      try {
        const response = await fetch('/api/learning-mode');
        if (response.ok) {
          const data = await response.json();
          setLearningMode(data.learningMode);
        }
      } catch (error) {
        console.error('Failed to load learning mode:', error);
      }
    };
    loadLearningMode();
  }, []);

  // Toggle learning mode
  const toggleLearningMode = async () => {
    try {
      const response = await fetch('/api/learning-mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !learningMode })
      });
      
      if (response.ok) {
        const data = await response.json();
        setLearningMode(data.learningMode);
      }
    } catch (error) {
      console.error('Failed to toggle learning mode:', error);
    }
  };

  // Apply preset
  const applyPreset = (presetKey: string) => {
    const preset = presets[presetKey];
    if (preset) {
      setParams({
        ...preset,
        seed: preset.seed === 'random' ? 'random' : preset.seed.toString(),
        loras: preset.loras ?? []
      });
      setSelectedPreset(presetKey);
    }
  };

  // Apply preset bucket to experiment grid
  const applyPresetBucket = (bucketKey: string) => {
    const bucket = PRESET_BUCKETS[bucketKey as keyof typeof PRESET_BUCKETS];
    if (bucket) {
      setExperimentParams(prev => ({
        ...prev,
        grid: bucket.grid
      }));
    }
  };

  // Calculate experiment combinations
  const calculateCombinations = () => {
    const { prompts, grid } = experimentParams;
    let combinations = prompts.length;
    
    Object.values(grid).forEach((values: any) => {
      if (Array.isArray(values)) {
        combinations *= values.length;
      } else if (values && typeof values === 'object' && values.weight) {
        combinations *= values.weight.length;
      }
    });
    
    return combinations;
  };

  const handleGenerate = () => {
    if (!selectedImage) return;
    
    const generateParams = {
      ...params,
      seed: params.seed === 'random' ? Math.floor(Math.random() * 1000000) : parseInt(params.seed)
    };
    
    onGenerate(generateParams);
  };

  const handleExperiment = () => {
    if (!selectedImage) return;
    
    const expParams = {
      ...experimentParams,
      sourceId: selectedImage.id
    };
    
    onExperiment(expParams);
  };

  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold text-[var(--fg-900)]">Generate Variations</h2>
        
        {/* Learning Mode Toggle */}
        <div className="flex items-center space-x-2">
          <label className="flex items-center space-x-2 text-sm text-gray-600 cursor-pointer">
            <input
              type="checkbox"
              checked={learningMode}
              onChange={toggleLearningMode}
              className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <span>Parameter Learning</span>
          </label>
          {learningMode && (
            <div className="text-xs text-green-600 font-medium">
              📊 Tracking
            </div>
          )}
        </div>
      </div>
      
      {learningMode && (
        <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="text-sm text-blue-800">
            <strong>Parameter Learning Mode:</strong> Tracking which parameter sets work best when you save/delete variations.
          </div>
        </div>
      )}
      
      {!selectedImage && (
        <div className="text-center py-8 text-[var(--fg-400)]">
          <div className="text-2xl mb-2">🎯</div>
          <p>Select an image to generate variations</p>
        </div>
      )}

      {selectedImage && (
        <>
          {/* Tabs */}
          <div className="flex space-x-1 mb-6">
            <button
              onClick={() => setActiveTab('single')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'single'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Single Generate
            </button>
            <button
              onClick={() => setActiveTab('experiment')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'experiment'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Experiment/Sweep
            </button>
            <button
              onClick={() => setActiveTab('bulk')}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === 'bulk'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              All Presets
            </button>
          </div>

          {/* Progress */}
          {progress && progress.total > 0 && (
            <div className="mb-6">
              <div className="flex justify-between text-sm text-gray-600 mb-2">
                <span>{progress.message}</span>
                <span>{progress.current} / {progress.total}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(progress.current / progress.total) * 100}%` }}
                />
              </div>
            </div>
          )}

          {activeTab === 'bulk' ? (
            /* Bulk Preset Generation Tab */
            <BulkPresetGeneration
              selectedImageId={selectedImage.id}
              onGenerationComplete={onGenerationComplete}
            />
          ) : activeTab === 'single' ? (
            /* Single Generate Tab */
            <div className="space-y-6">
              {/* Preset Selection */}
              {Object.keys(presets).length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-[var(--fg-900)] mb-2"> 
                    Preset
                  </label>
                  <select
                    value={selectedPreset}
                    onChange={(e) => applyPreset(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {Object.entries(presets).map(([key, preset]) => (
                      <option key={key} value={key}>
                        {preset.name} - {preset.description}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Prompt */}
              <div>
                <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                  Prompt
                </label>
                <textarea
                  value={params.prompt}
                  onChange={(e) => setParams(prev => ({ ...prev, prompt: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                  placeholder="Describe your desired variation..."
                />
              </div>

              {/* Negative Prompt */}
              <div>
                <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                  Negative Prompt
                </label>
                <textarea
                  value={params.negative_prompt}
                  onChange={(e) => setParams(prev => ({ ...prev, negative_prompt: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={2}
                  placeholder="What to avoid..."
                />
              </div>

              {/* Parameters */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                    Denoise Strength
                  </label>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={params.denoise_strength}
                    onChange={(e) => setParams(prev => ({ ...prev, denoise_strength: parseFloat(e.target.value) }))}
                    className="w-full"
                  />
                  <div className="text-xs text-gray-500 mt-1">{params.denoise_strength}</div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                    Guidance Scale
                  </label>
                  <input
                    type="range"
                    min="1.0"
                    max="10.0"
                    step="0.1"
                    value={params.guidance_scale}
                    onChange={(e) => setParams(prev => ({ ...prev, guidance_scale: parseFloat(e.target.value) }))}
                    className="w-full"
                  />
                  <div className="text-xs text-gray-500 mt-1">{params.guidance_scale}</div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                    Steps
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={params.steps}
                    onChange={(e) => setParams(prev => ({ ...prev, steps: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                    IP Adapter Weight
                  </label>
                  <input
                    type="range"
                    min="0.0"
                    max="1.0"
                    step="0.05"
                    value={params.ip_adapter_weight}
                    onChange={(e) => setParams(prev => ({ ...prev, ip_adapter_weight: parseFloat(e.target.value) }))}
                    className="w-full"
                  />
                  <div className="text-xs text-gray-500 mt-1">{params.ip_adapter_weight}</div>
                </div>
              </div>

              {/* Generate Button */}
              {isGenerating ? (
                <div className="space-y-3">
                  <button
                    onClick={onStop}
                    className="w-full bg-red-600 text-white py-3 px-4 rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Stop Generation
                  </button>
                  {progress && progress.message && (
                    <div className="text-center text-sm text-gray-600">
                      {progress.message}
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={handleGenerate}
                  className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 transition-colors"
                >
                  Generate Variation
                </button>
              )}
            </div>
          ) : (
            /* Experiment Tab */
            <div className="space-y-6">
              {/* Preset Bucket Selection */}
              <div>
                <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                  Preset Bucket
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {Object.entries(PRESET_BUCKETS).map(([key, bucket]) => (
                    <button
                      key={key}
                      onClick={() => applyPresetBucket(key)}
                      className="px-3 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <div className="font-medium">{bucket.name}</div>
                      <div className="text-xs text-gray-500">{bucket.description}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Prompt Candidates */}
              <div>
                <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                  Prompt Candidates (one per line)
                </label>
                <textarea
                  value={experimentParams.prompts.join('\n')}
                  onChange={(e) => setExperimentParams(prev => ({ 
                    ...prev, 
                    prompts: e.target.value.split('\n').filter(p => p.trim()) 
                  }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={4}
                  placeholder="prompt 1&#10;prompt 2&#10;prompt 3"
                />
              </div>

              {/* Parameter Grid */}
              <div className="space-y-4">
                <h3 className="font-medium text-gray-900">Parameter Grid</h3>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                      Denoise Strength
                    </label>
                    <input
                      type="text"
                      value={experimentParams.grid.denoise_strength.join(', ')}
                      onChange={(e) => setExperimentParams(prev => ({
                        ...prev,
                        grid: {
                          ...prev.grid,
                          denoise_strength: e.target.value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v))
                        }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0.45, 0.55, 0.65"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                      CFG Scale
                    </label>
                    <input
                      type="text"
                      value={experimentParams.grid.cfg_scale.join(', ')}
                      onChange={(e) => setExperimentParams(prev => ({
                        ...prev,
                        grid: {
                          ...prev.grid,
                          cfg_scale: e.target.value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v))
                        }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="2.0, 2.5, 3.0"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                      Steps
                    </label>
                    <input
                      type="text"
                      value={experimentParams.grid.steps.join(', ')}
                      onChange={(e) => setExperimentParams(prev => ({
                        ...prev,
                        grid: {
                          ...prev.grid,
                          steps: e.target.value.split(',').map(v => parseInt(v.trim())).filter(v => !isNaN(v))
                        }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="18, 22, 26"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                      IP Adapter Weight
                    </label>
                    <input
                      type="text"
                      value={experimentParams.grid.ip_adapter_weight.join(', ')}
                      onChange={(e) => setExperimentParams(prev => ({
                        ...prev,
                        grid: {
                          ...prev.grid,
                          ip_adapter_weight: e.target.value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v))
                        }
                      }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0.7, 0.8, 0.9"
                    />
                  </div>
                </div>

                {/* Concurrency */}
                <div>
                  <label className="block text-sm font-medium text-[var(--fg-900)] mb-2">
                    Max Concurrency: {experimentParams.maxConcurrency}
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={experimentParams.maxConcurrency}
                    onChange={(e) => setExperimentParams(prev => ({ 
                      ...prev, 
                      maxConcurrency: parseInt(e.target.value) 
                    }))}
                    className="w-full"
                  />
                </div>

                {/* Combinations Estimate */}
                <div className="bg-gray-50 rounded-lg p-4">
                  <div className="text-sm text-gray-600">
                    <strong>Estimated Combinations:</strong> {calculateCombinations()}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    This will generate {calculateCombinations()} variations
                  </div>
                </div>
              </div>

              {/* Experiment Button */}
              {isGenerating ? (
                <div className="space-y-3">
                  <button
                    onClick={onStop}
                    className="w-full bg-red-600 text-white py-3 px-4 rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Stop Experiment
                  </button>
                  {progress && progress.message && (
                    <div className="text-center text-sm text-gray-600">
                      {progress.message}
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={handleExperiment}
                  disabled={calculateCombinations() === 0}
                  className="w-full bg-purple-600 text-white py-3 px-4 rounded-lg hover:bg-purple-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                >
                  {`Run Experiment (${calculateCombinations()} variations)`}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
