'use client';

// /components/GeneratePanel.tsx
// === CURSOR: PURPOSE === Single + Sweep input; posts to /api/variations
// To change button labels, search for CURSOR: COPY VARIATION LABELS

import { useState, useEffect } from 'react';
import { Params } from '@/lib/core';
import { Presets, Preset } from '@/lib/types';
import PresetDropdown from './PresetDropdown';

interface GeneratePanelProps {
  selectedImageId?: string;
  onGenerate?: (args: GenerateArgs) => void;
  isGenerating?: boolean;
  progress?: string;
}

interface GenerateArgs {
  sourceId: string;
  prompt: string;
  negative_prompt?: string;
  params: Params;
  batch: number;
}

export default function GeneratePanel({ 
  selectedImageId, 
  onGenerate, 
  isGenerating = false,
  progress 
}: GeneratePanelProps) {
  const [presets, setPresets] = useState<Presets>({});
  const [selectedPreset, setSelectedPreset] = useState<string>('');
  
  const [formData, setFormData] = useState({
    prompt: 'villain creature, jagged carapace, asymmetrical horns, fractured silhouette, high-contrast inked shading',
    negative_prompt: 'text, watermark, signature',
    denoise_strength: 0.5,
    steps: 20,
    guidance_scale: 5.5,
    seed: Math.floor(Math.random() * 1000000),
    batch: 4,
    width: 1024,
    height: 1024,
    ip_adapter_weight: 0.6,
    controlnet_enabled: true,
    controlnet_type: 'lineart' as 'lineart' | 'softedge' | 'reference' | 'none',
    controlnet_weight: 0.55
  });

  // Fetch presets on mount
  useEffect(() => {
    const fetchPresets = async () => {
      try {
        const response = await fetch('/api/presets');
        if (response.ok) {
          const presetsData = await response.json();
          setPresets(presetsData);
          
          // Auto-load the default preset (Character Variation)
          const defaultPresetKey = presetsData['__default__'] || 'character-variation';
          if (presetsData[defaultPresetKey]) {
            setSelectedPreset(defaultPresetKey);
            // Load the preset data directly
            const preset = presetsData[defaultPresetKey];
            setFormData(prev => ({
              ...prev,
              prompt: preset.prompt,
              negative_prompt: preset.negative_prompt,
              denoise_strength: preset.denoise_strength,
              guidance_scale: preset.guidance_scale,
              steps: preset.steps || 20,
              ip_adapter_weight: preset.ip_weight,
              controlnet_enabled: preset.controlnet.enabled,
              controlnet_type: preset.controlnet.type,
              controlnet_weight: preset.controlnet.weight
            }));
          }
        }
      } catch (error) {
        console.error('Failed to fetch presets:', error);
      }
    };
    
    fetchPresets();
  }, []);

  const handleInputChange = (field: keyof typeof formData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const loadPreset = (presetKey: string) => {
    const preset = presets[presetKey];
    if (!preset) return;
    
    setFormData(prev => ({
      ...prev,
      prompt: preset.prompt,
      negative_prompt: preset.negative_prompt,
      denoise_strength: preset.denoise_strength,
      guidance_scale: preset.guidance_scale,
      steps: preset.steps || 20,
      ip_adapter_weight: preset.ip_weight,
      controlnet_enabled: preset.controlnet.enabled,
      controlnet_type: preset.controlnet.type,
      controlnet_weight: preset.controlnet.weight
    }));
  };

  const handlePresetSelect = (presetKey: string) => {
    setSelectedPreset(presetKey);
    if (presetKey) {
      loadPreset(presetKey);
    }
  };

  const handlePresetEdit = async (key: string, newName: string, newDescription: string) => {
    try {
      const updatedPreset = {
        ...presets[key],
        name: newName,
        description: newDescription
      };
      
      const response = await fetch('/api/presets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, preset: updatedPreset })
      });
      
      if (response.ok) {
        setPresets(prev => ({ ...prev, [key]: updatedPreset }));
      }
    } catch (error) {
      console.error('Failed to update preset:', error);
    }
  };

  const handlePresetDelete = async (key: string) => {
    try {
      const response = await fetch(`/api/presets?key=${encodeURIComponent(key)}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        const newPresets = { ...presets };
        delete newPresets[key];
        setPresets(newPresets);
        
        if (selectedPreset === key) {
          setSelectedPreset('');
        }
      }
    } catch (error) {
      console.error('Failed to delete preset:', error);
    }
  };

  const handleGenerate = (batchSize: number) => {
    if (!selectedImageId || !onGenerate) return;

    const params: Params = {
      prompt: formData.prompt,
      negative_prompt: formData.negative_prompt,
      steps: formData.steps,
      guidance_scale: formData.guidance_scale,
      denoise_strength: formData.denoise_strength,
      seed: formData.seed,
      width: formData.width,
      height: formData.height,
      ip_weight: formData.ip_adapter_weight,
      controlnet: {
        type: formData.controlnet_enabled ? formData.controlnet_type : 'none',
        weight: formData.controlnet_weight
      }
    };

    onGenerate({
      sourceId: selectedImageId,
      prompt: formData.prompt,
      negative_prompt: formData.negative_prompt,
      params,
      batch: batchSize
    });
  };

  const randomizeSeed = () => {
    setFormData(prev => ({ ...prev, seed: Math.floor(Math.random() * 1000000) }));
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="p-lg">
        <h2 className="text-lg font-semibold mb-lg text-[var(--fg-900)]">
          Generate Variations
        </h2>

        {!selectedImageId && (
          <div className="text-center py-xl">
            <p className="text-[var(--fg-400)]">Select an image to generate variations</p>
          </div>
        )}

        {selectedImageId && (
          <div className="space-y-lg">
            {/* Preset Section */}
            <div className="form-group">
              <label>Preset</label>
              <PresetDropdown
                presets={presets}
                selectedKey={selectedPreset}
                onSelect={handlePresetSelect}
                onEdit={handlePresetEdit}
                onDelete={handlePresetDelete}
              />
            </div>

            {/* Prompt Section */}
            <div className="form-group">
              <label>Prompt</label>
              <textarea
                value={formData.prompt}
                onChange={(e) => handleInputChange('prompt', e.target.value)}
                rows={3}
                placeholder="Describe the variations you want..."
              />
            </div>

            <div className="form-group">
              <label>Negative Prompt</label>
              <input
                type="text"
                value={formData.negative_prompt}
                onChange={(e) => handleInputChange('negative_prompt', e.target.value)}
                placeholder="What to avoid..."
              />
            </div>

            {/* Denoise Strength */}
            <div className="form-group">
              <label>
                Denoise Strength: {formData.denoise_strength}
                <span className="text-xs text-[var(--fg-400)] ml-sm">
                  Higher = more different
                </span>
              </label>
              <input
                type="range"
                min="0.35"
                max="0.70"
                step="0.01"
                value={formData.denoise_strength}
                onChange={(e) => handleInputChange('denoise_strength', parseFloat(e.target.value))}
              />
            </div>

            {/* IP Weight */}
            <div className="form-group">
              <label>
                IP Adapter Weight: {formData.ip_adapter_weight}
                <span className="text-xs text-[var(--fg-400)] ml-sm">
                  Higher = stronger style lock
                </span>
              </label>
              <input
                type="range"
                min="0.4"
                max="1.0"
                step="0.05"
                value={formData.ip_adapter_weight}
                onChange={(e) => handleInputChange('ip_adapter_weight', parseFloat(e.target.value))}
              />
            </div>

            {/* ControlNet */}
            <div className="form-group">
              <label>
                <input
                  type="checkbox"
                  checked={formData.controlnet_enabled}
                  onChange={(e) => handleInputChange('controlnet_enabled', e.target.checked)}
                  className="mr-sm"
                />
                Use ControlNet
              </label>
              
              {formData.controlnet_enabled && (
                <div className="mt-sm">
                  <select
                    value={formData.controlnet_type}
                    onChange={(e) => handleInputChange('controlnet_type', e.target.value as 'lineart' | 'canny' | 'tile')}
                    className="mb-sm"
                  >
                    <option value="lineart">Line Art</option>
                    <option value="canny">Canny</option>
                    <option value="tile">Tile</option>
                  </select>
                  
                  <label>
                    ControlNet Weight: {formData.controlnet_weight}
                    <span className="text-xs text-[var(--fg-400)] ml-sm">
                      Higher = stronger structure control
                    </span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={formData.controlnet_weight}
                    onChange={(e) => handleInputChange('controlnet_weight', parseFloat(e.target.value))}
                  />
                </div>
              )}
            </div>

            {/* Steps and Guidance */}
            <div className="grid grid-cols-2 gap-md">
              <div className="form-group">
                <label>Steps</label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={formData.steps || 20}
                  onChange={(e) => handleInputChange('steps', parseInt(e.target.value) || 20)}
                />
              </div>
              
              <div className="form-group">
                <label>Guidance Scale</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  step="0.1"
                  value={formData.guidance_scale}
                  onChange={(e) => handleInputChange('guidance_scale', parseFloat(e.target.value))}
                />
              </div>
            </div>

            {/* Seed */}
            <div className="form-group">
              <label>Seed</label>
              <div className="flex gap-sm">
                <input
                  type="number"
                  value={formData.seed}
                  onChange={(e) => handleInputChange('seed', parseInt(e.target.value))}
                  className="flex-1"
                />
                <button onClick={randomizeSeed} className="btn">
                  🎲
                </button>
              </div>
            </div>

            {/* Batch Size */}
            <div className="form-group">
              <label>Batch Size: {formData.batch}</label>
              <input
                type="range"
                min="1"
                max="10"
                value={formData.batch || 4}
                onChange={(e) => handleInputChange('batch', parseInt(e.target.value) || 4)}
              />
            </div>

            {/* Progress */}
            {isGenerating && (
              <div className="text-center py-md bg-[var(--bg-secondary)] rounded-lg">
                <div className="animate-spin w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full mx-auto mb-sm" />
                <p className="text-sm text-[var(--fg-600)]">
                  {progress || 'Generating variations...'}
                </p>
              </div>
            )}

            {/* Generate Button */}
            <button
              onClick={() => handleGenerate(formData.batch)}
              disabled={isGenerating}
              className="btn btn-primary w-full"
            >
              Generate {formData.batch} Image{formData.batch !== 1 ? 's' : ''}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}