'use client';

import { useState, useEffect } from 'react';
import { Presets, Preset } from '@/lib/types';

interface BulkPresetGenerationProps {
  selectedImageId?: string;
  onGenerationComplete?: () => void;
}

interface PresetProgress {
  presetKey: string;
  presetName: string;
  status: 'pending' | 'generating' | 'completed' | 'error';
  variationCount?: number;
  error?: string;
}

interface GenerationProgress {
  total: number;
  completed: number;
  currentPreset?: string;
  presetProgress: PresetProgress[];
}

export default function BulkPresetGeneration({ 
  selectedImageId, 
  onGenerationComplete 
}: BulkPresetGenerationProps) {
  const [presets, setPresets] = useState<Presets>({});
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Fetch presets on mount
  useEffect(() => {
    const fetchPresets = async () => {
      try {
        const response = await fetch('/api/presets');
        if (response.ok) {
          const presetsData = await response.json();
          setPresets(presetsData);
        }
      } catch (error) {
        console.error('Failed to fetch presets:', error);
      }
    };
    
    fetchPresets();
  }, []);

  const getPresetKeys = () => {
    return Object.keys(presets).filter(key => key !== '__default__');
  };

  const handleGenerateAllPresets = async () => {
    if (!selectedImageId) return;

    setIsGenerating(true);
    setError(null);
    setProgress(null);

    const presetKeys = getPresetKeys();
    const initialProgress: GenerationProgress = {
      total: presetKeys.length,
      completed: 0,
      presetProgress: presetKeys.map(key => ({
        presetKey: key,
        presetName: presets[key]?.name || key,
        status: 'pending'
      }))
    };
    setProgress(initialProgress);

    try {
      const response = await fetch('/api/generate-all-presets', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sourceId: selectedImageId,
          params: {
            width: 512,
            height: 512,
            batch_size: 1
          }
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to start bulk generation');
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('No response stream available');
      }

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.trim()) {
            try {
              const data = JSON.parse(line);
              handleStreamData(data);
            } catch (e) {
              console.error('Failed to parse stream data:', line);
            }
          }
        }
      }
    } catch (err: any) {
      console.error('Bulk generation error:', err);
      setError(err.message || 'Bulk generation failed');
    } finally {
      setIsGenerating(false);
      if (onGenerationComplete) {
        onGenerationComplete();
      }
    }
  };

  const handleStreamData = (data: any) => {
    switch (data.type) {
      case 'start':
        setProgress(prev => prev ? { ...prev, total: data.total } : null);
        break;
      
      case 'preset_start':
        setProgress(prev => {
          if (!prev) return null;
          const updated = { ...prev };
          updated.presetProgress = updated.presetProgress.map(p => 
            p.presetKey === data.presetKey 
              ? { ...p, status: 'generating' }
              : p
          );
          updated.currentPreset = data.presetName;
          return updated;
        });
        break;
      
      case 'preset_complete':
        setProgress(prev => {
          if (!prev) return null;
          const updated = { ...prev };
          updated.presetProgress = updated.presetProgress.map(p => 
            p.presetKey === data.presetKey 
              ? { ...p, status: 'completed', variationCount: data.variationCount }
              : p
          );
          updated.completed = updated.presetProgress.filter(p => p.status === 'completed').length;
          return updated;
        });
        break;
      
      case 'preset_error':
        setProgress(prev => {
          if (!prev) return null;
          const updated = { ...prev };
          updated.presetProgress = updated.presetProgress.map(p => 
            p.presetKey === data.presetKey 
              ? { ...p, status: 'error', error: data.error }
              : p
          );
          return updated;
        });
        break;
      
      case 'done':
        setProgress(prev => prev ? { ...prev, completed: data.completed } : null);
        break;
      
      case 'error':
        setError(data.message);
        break;
    }
  };

  const getStatusIcon = (status: PresetProgress['status']) => {
    switch (status) {
      case 'pending':
        return '⏳';
      case 'generating':
        return '🔄';
      case 'completed':
        return '✅';
      case 'error':
        return '❌';
      default:
        return '⏳';
    }
  };

  const getStatusColor = (status: PresetProgress['status']) => {
    switch (status) {
      case 'pending':
        return 'text-[var(--fg-400)]';
      case 'generating':
        return 'text-[var(--accent)]';
      case 'completed':
        return 'text-green-600';
      case 'error':
        return 'text-red-600';
      default:
        return 'text-[var(--fg-400)]';
    }
  };

  const presetKeys = getPresetKeys();
  const hasPresets = presetKeys.length > 0;

  return (
    <div className="space-y-lg">
      <div className="form-group">
        <h3 className="text-lg font-semibold mb-md text-[var(--fg-900)]">
          Generate All Presets
        </h3>
        <p className="text-sm text-[var(--fg-600)] mb-lg">
          Generate variations using all available presets ({presetKeys.length} presets)
        </p>
        
        {!hasPresets && (
          <div className="text-center py-lg bg-[var(--bg-secondary)] rounded-lg">
            <p className="text-[var(--fg-400)]">No presets available</p>
          </div>
        )}

        {hasPresets && !selectedImageId && (
          <div className="text-center py-lg bg-[var(--bg-secondary)] rounded-lg">
            <p className="text-[var(--fg-400)]">Select an image to generate variations</p>
          </div>
        )}

        {hasPresets && selectedImageId && (
          <button
            onClick={handleGenerateAllPresets}
            disabled={isGenerating}
            className="btn btn-primary w-full"
          >
            {isGenerating ? 'Generating...' : `Generate All Presets (${presetKeys.length})`}
          </button>
        )}
      </div>

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-md">
          <div className="flex">
            <div className="flex-shrink-0">
              <span className="text-red-400">❌</span>
            </div>
            <div className="ml-sm">
              <h3 className="text-sm font-medium text-red-800">Generation Error</h3>
              <div className="mt-sm text-sm text-red-700">
                {error}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Progress Display */}
      {progress && (
        <div className="bg-[var(--bg-secondary)] rounded-lg p-lg">
          <div className="flex items-center justify-between mb-md">
            <h4 className="text-sm font-medium text-[var(--fg-900)]">
              Generation Progress
            </h4>
            <span className="text-sm text-[var(--fg-600)]">
              {progress.completed} / {progress.total} completed
            </span>
          </div>

          {/* Overall Progress Bar */}
          <div className="w-full bg-[var(--bg-tertiary)] rounded-full h-2 mb-lg">
            <div 
              className="bg-[var(--accent)] h-2 rounded-full transition-all duration-300"
              style={{ width: `${(progress.completed / progress.total) * 100}%` }}
            />
          </div>

          {/* Current Preset */}
          {progress.currentPreset && (
            <div className="text-center py-sm bg-[var(--bg-tertiary)] rounded-lg mb-md">
              <div className="animate-spin w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full mx-auto mb-sm" />
              <p className="text-sm text-[var(--fg-600)]">
                Generating: {progress.currentPreset}
              </p>
            </div>
          )}

          {/* Preset List */}
          <div className="space-y-sm">
            {progress.presetProgress.map((preset) => (
              <div 
                key={preset.presetKey}
                className="flex items-center justify-between py-sm px-md bg-[var(--bg-tertiary)] rounded-lg"
              >
                <div className="flex items-center space-x-sm">
                  <span className={`text-sm ${getStatusColor(preset.status)}`}>
                    {getStatusIcon(preset.status)}
                  </span>
                  <span className="text-sm text-[var(--fg-900)]">
                    {preset.presetName}
                  </span>
                </div>
                
                <div className="text-right">
                  {preset.status === 'completed' && preset.variationCount && (
                    <span className="text-xs text-[var(--fg-600)]">
                      {preset.variationCount} variation{preset.variationCount !== 1 ? 's' : ''}
                    </span>
                  )}
                  {preset.status === 'error' && preset.error && (
                    <span className="text-xs text-red-600">
                      {preset.error}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Preset List Preview */}
      {!isGenerating && !progress && hasPresets && (
        <div className="bg-[var(--bg-secondary)] rounded-lg p-lg">
          <h4 className="text-sm font-medium text-[var(--fg-900)] mb-md">
            Presets to Generate ({presetKeys.length})
          </h4>
          <div className="space-y-sm">
            {presetKeys.map((key) => {
              const preset = presets[key];
              return (
                <div key={key} className="flex items-center justify-between py-sm px-md bg-[var(--bg-tertiary)] rounded-lg">
                  <div>
                    <div className="text-sm font-medium text-[var(--fg-900)]">
                      {preset?.name || key}
                    </div>
                    {preset?.description && (
                      <div className="text-xs text-[var(--fg-600)]">
                        {preset.description}
                      </div>
                    )}
                  </div>
                  <span className="text-xs text-[var(--fg-400)]">⏳</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
