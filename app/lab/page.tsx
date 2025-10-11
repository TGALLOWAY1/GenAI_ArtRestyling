'use client';

// /app/lab/page.tsx - The main lab interface with 3-pane UI
// === CURSOR: PURPOSE === Single page with Gallery | Preview | Generate panels
// This is the only page needed for the simplified app

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { ImageRec, VariationRec } from '@/lib/core';
import { Preset } from '@/lib/types';
import Gallery from '@/components/Gallery';
import Preview from '@/components/Preview';
import GeneratePanel from '@/components/GeneratePanel';
import VariationManager from '@/components/VariationManager';
import BlendWorkspace from '@/components/blend/BlendWorkspace';
import { ParameterAnalysis } from '@/lib/types';

export default function LabPage() {
  const searchParams = useSearchParams();
  const [originals, setOriginals] = useState<ImageRec[]>([]);
  const [variations, setVariations] = useState<VariationRec[]>([]);
  const [selectedImageId, setSelectedImageId] = useState<string>();
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);
  const [nextRefreshIn, setNextRefreshIn] = useState<number>(10);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [analytics, setAnalytics] = useState<ParameterAnalysis | null>(null);

  // Load images on component mount and initialize lastRefresh
  useEffect(() => {
    loadImages();
    setLastRefresh(new Date());
  }, []);

  // Auto-refresh every 10 seconds when enabled
  useEffect(() => {
    if (!autoRefresh) return;
    
    const interval = setInterval(() => {
      // Only refresh if not currently generating (to avoid interrupting generation)
      if (!isGenerating) {
        loadImages();
      }
    }, 10000); // 10 seconds

    return () => clearInterval(interval);
  }, [autoRefresh, isGenerating]);

  // Countdown timer for next refresh
  useEffect(() => {
    if (!autoRefresh) return;
    
    const countdownInterval = setInterval(() => {
      setNextRefreshIn(prev => {
        if (prev <= 1) {
          return 10; // Reset to 10 seconds
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownInterval);
  }, [autoRefresh]);

  const loadImages = async () => {
    try {
      setIsRefreshing(true);
      setError('');
      const response = await fetch('/api/images');
      if (!response.ok) {
        throw new Error('Failed to load images');
      }
      const data = await response.json();
      setOriginals(data.originals || []);
      setVariations(data.variations || []);
      setLastRefresh(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error loading images:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const loadAnalytics = async () => {
    try {
      const response = await fetch('/api/learning-mode/analysis');
      if (response.ok) {
        const data = await response.json();
        setAnalytics(data);
      }
    } catch (err) {
      console.error('Error loading analytics:', err);
    }
  };

  const handleGenerate = async (args: {
    sourceId: string;
    prompt: string;
    negative_prompt?: string;
    params: any;
    batch: number;
  }) => {
    setIsGenerating(true);
    setProgress('Starting generation...');
    setError('');

    try {
      const response = await fetch('/api/variations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(args),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to generate variations');
      }

      const result = await response.json();
      setProgress(`Generated ${result.variations.length} variations`);

      // Reload images to get the new variations
      await loadImages();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error generating variations:', err);
    } finally {
      setIsGenerating(false);
      setProgress('');
    }
  };

  const handleVariationSave = async (id: string, saved: boolean) => {
    try {
      const response = await fetch('/api/variations', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id, saved }),
      });

      if (!response.ok) {
        throw new Error('Failed to update save status');
      }

      // Update local state
      setVariations(prev => 
        prev.map(v => v.id === id ? { ...v, saved } : v)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error updating save status:', err);
    }
  };

  const handleVariationDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/variations?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete variation');
      }

      // Update local state
      setVariations(prev => prev.filter(v => v.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error deleting variation:', err);
    }
  };

  const handleSaveAsPreset = async (variation: VariationRec) => {
    const presetName = prompt('Enter preset name (or leave blank to use prompt):');
    if (presetName === null) return; // User cancelled
    
    // Convert variation to preset format
    const preset: Preset = {
      name: presetName || variation.prompt.slice(0, 30),
      description: `Created from variation ${variation.id}`,
      prompt: variation.prompt,
      negative_prompt: variation.negative_prompt || '',
      denoise_strength: variation.denoise_strength || 0.55,
      guidance_scale: variation.guidance_scale || 3.0,
      steps: variation.steps || 24,
      ip_weight: variation.ip_adapter_weight || 0.8,
      ip_adapter_style_weight: variation.ip_adapter_weight || 0.8,
      ip_adapter_color_weight: variation.ip_adapter_weight || 0.8,
      controlnet: variation.controlnet ? { 
        enabled: variation.controlnet.type !== 'none', 
        type: variation.controlnet.type as 'lineart' | 'softedge' | 'reference' | 'none', 
        weight: variation.controlnet.weight 
      } : { enabled: false, type: 'lineart', weight: 0 }
    };
    
    try {
      const response = await fetch('/api/presets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: presetName, preset })
      });
      
      if (response.ok) {
        alert('Preset saved successfully!');
      } else {
        const errorData = await response.json();
        alert(`Failed to save preset: ${errorData.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Failed to save preset:', error);
      alert('Failed to save preset');
    }
  };

  const handleOriginalDelete = async (id: string) => {
    try {
      const response = await fetch('/api/delete-image', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id }),
      });

      if (!response.ok) {
        throw new Error('Failed to delete original image');
      }

      // Update local state
      setOriginals(prev => prev.filter(img => img.id !== id));
      
      // If the deleted image was selected, clear selection
      if (selectedImageId === id) {
        setSelectedImageId(undefined);
      }
      
      // Also remove any variations associated with this original
      setVariations(prev => prev.filter(v => v.parentId !== id));
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error deleting original image:', err);
    }
  };

  const selectedImage = selectedImageId 
    ? originals.find(img => img.id === selectedImageId)
    : undefined;

  // Check for blend mode
  const mode = searchParams.get('mode');
  const aId = searchParams.get('a');
  const bId = searchParams.get('b');

  if (mode === 'blend' && aId && bId) {
    // Find images A and B in manifest
    const imageA = originals.find(img => img.id === aId) || 
                  variations.find(v => v.id === aId);
    const imageB = originals.find(img => img.id === bId) || 
                  variations.find(v => v.id === bId);

    if (imageA && imageB) {
      return <BlendWorkspace a={imageA} b={imageB} />;
    } else {
      return (
        <div className="min-h-screen bg-[var(--bg)] flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-xl font-semibold text-[var(--fg-900)] mb-md">
              Images Not Found
            </h1>
            <p className="text-[var(--fg-400)] mb-lg">
              One or both images for blending could not be found.
            </p>
            <button
              onClick={() => window.history.back()}
              className="btn btn-primary"
            >
              Go Back
            </button>
          </div>
        </div>
      );
    }
  }

  return (
    <div className="min-h-screen bg-[var(--bg)]">
      
      {/* Header */}
      <header className="border-b border-[var(--border)] bg-[var(--bg-secondary)]">
        <div className="p-lg">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-semibold text-[var(--fg-900)]">
                GenAI Artwork Lab
              </h1>
              <p className="text-sm text-[var(--fg-400)] mt-xs">
                Select an image, generate variations, and explore different prompts
              </p>
            </div>
            
            {/* Analytics Toggle */}
            <button
              onClick={() => {
                setShowAnalytics(!showAnalytics);
                if (!showAnalytics) {
                  loadAnalytics();
                }
              }}
              className="px-3 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              {showAnalytics ? 'Hide' : 'Show'} Analytics
            </button>
          </div>
        </div>
      </header>

      {/* Analytics Section */}
      {showAnalytics && (
        <div className="border-b border-[var(--border)] bg-[var(--bg-secondary)] p-lg">
          <h2 className="text-lg font-semibold text-[var(--fg-900)] mb-4">Parameter Learning Analytics</h2>
          
          {analytics ? (
            <div className="space-y-4">
              {/* Summary Stats */}
              <div className="grid grid-cols-4 gap-4">
                <div className="bg-white p-3 rounded-lg border">
                  <div className="text-2xl font-bold text-blue-600">{analytics.totalTracked}</div>
                  <div className="text-sm text-gray-600">Total Tracked</div>
                </div>
                <div className="bg-white p-3 rounded-lg border">
                  <div className="text-2xl font-bold text-green-600">{analytics.totalSaved}</div>
                  <div className="text-sm text-gray-600">Saved</div>
                </div>
                <div className="bg-white p-3 rounded-lg border">
                  <div className="text-2xl font-bold text-red-600">{analytics.totalDeleted}</div>
                  <div className="text-sm text-gray-600">Deleted</div>
                </div>
                <div className="bg-white p-3 rounded-lg border">
                  <div className="text-2xl font-bold text-purple-600">{(analytics.successRate * 100).toFixed(1)}%</div>
                  <div className="text-sm text-gray-600">Success Rate</div>
                </div>
              </div>

              {/* Preset Stats */}
              {analytics.presetStats.length > 0 && (
                <div>
                  <h3 className="font-semibold text-[var(--fg-900)] mb-2">Preset Performance</h3>
                  <div className="bg-white rounded-lg border overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="text-left p-2">Preset</th>
                          <th className="text-right p-2">Used</th>
                          <th className="text-right p-2">Saved</th>
                          <th className="text-right p-2">Success Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {analytics.presetStats.map((preset) => (
                          <tr key={preset.presetKey} className="border-t">
                            <td className="p-2">{preset.presetName}</td>
                            <td className="text-right p-2">{preset.totalUsed}</td>
                            <td className="text-right p-2">{preset.saved}</td>
                            <td className="text-right p-2">
                              <span className={`font-medium ${
                                preset.successRate > 0.5 ? 'text-green-600' : 
                                preset.successRate > 0.3 ? 'text-yellow-600' : 'text-red-600'
                              }`}>
                                {(preset.successRate * 100).toFixed(1)}%
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Parameter Stats */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Denoise Strength */}
                {analytics.paramStats.denoise_strength.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-[var(--fg-900)] mb-2">Denoise Strength</h3>
                    <div className="bg-white rounded-lg border p-3">
                      {analytics.paramStats.denoise_strength.slice(0, 5).map((stat) => (
                        <div key={stat.value} className="flex justify-between text-sm mb-1">
                          <span>{stat.value}</span>
                          <span className={`font-medium ${
                            stat.successRate > 0.5 ? 'text-green-600' : 
                            stat.successRate > 0.3 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {(stat.successRate * 100).toFixed(0)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* IP Adapter Weight */}
                {analytics.paramStats.ip_adapter_weight.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-[var(--fg-900)] mb-2">IP Adapter Weight</h3>
                    <div className="bg-white rounded-lg border p-3">
                      {analytics.paramStats.ip_adapter_weight.slice(0, 5).map((stat) => (
                        <div key={stat.value} className="flex justify-between text-sm mb-1">
                          <span>{stat.value}</span>
                          <span className={`font-medium ${
                            stat.successRate > 0.5 ? 'text-green-600' : 
                            stat.successRate > 0.3 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {(stat.successRate * 100).toFixed(0)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Guidance Scale */}
                {analytics.paramStats.guidance_scale.length > 0 && (
                  <div>
                    <h3 className="font-semibold text-[var(--fg-900)] mb-2">Guidance Scale</h3>
                    <div className="bg-white rounded-lg border p-3">
                      {analytics.paramStats.guidance_scale.slice(0, 5).map((stat) => (
                        <div key={stat.value} className="flex justify-between text-sm mb-1">
                          <span>{stat.value}</span>
                          <span className={`font-medium ${
                            stat.successRate > 0.5 ? 'text-green-600' : 
                            stat.successRate > 0.3 ? 'text-yellow-600' : 'text-red-600'
                          }`}>
                            {(stat.successRate * 100).toFixed(0)}%
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Export Button */}
              <div className="flex justify-end">
                <button
                  onClick={async () => {
                    try {
                      const response = await fetch('/api/learning-mode/history');
                      const data = await response.json();
                      const blob = new Blob([JSON.stringify(data.history, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `parameter-history-${new Date().toISOString().split('T')[0]}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      console.error('Error exporting history:', err);
                    }
                  }}
                  className="px-4 py-2 text-sm bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
                >
                  Export History
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <div className="text-2xl mb-2">📊</div>
              <p>No parameter learning data available yet.</p>
              <p className="text-sm">Enable Parameter Learning mode and save/delete some variations to see analytics.</p>
            </div>
          )}
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-900/20 border border-red-500 text-red-200 p-md mx-lg mt-md rounded-lg">
          <strong>Error:</strong> {error}
          <button 
            onClick={() => setError('')}
            className="ml-sm text-red-300 hover:text-red-100"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main 3-pane Layout */}
      <div className="flex h-[calc(100vh-120px)]">
        {/* Left Panel: Gallery */}
        <div className="w-1/4 border-r border-[var(--border)] bg-[var(--bg-secondary)]">
          <Gallery
            items={originals}
            selectedId={selectedImageId}
            onSelect={setSelectedImageId}
            onDelete={handleOriginalDelete}
          />
        </div>

        {/* Center Panel: Preview */}
        <div className="flex-1">
          <Preview
            selectedImage={selectedImage}
            variations={variations}
            onVariationSave={handleVariationSave}
            onVariationDelete={handleVariationDelete}
            onSaveAsPreset={handleSaveAsPreset}
            setVariations={setVariations}
          />
        </div>

        {/* Right Panel: Generate */}
        <div className="w-1/4 border-l border-[var(--border)] bg-[var(--bg-secondary)]">
          <GeneratePanel
            selectedImageId={selectedImageId}
            onGenerate={handleGenerate}
            isGenerating={isGenerating}
            progress={progress}
          />
        </div>
      </div>

      {/* Status Bar */}
      <div className="border-t border-[var(--border)] bg-[var(--bg-secondary)] p-sm text-xs text-[var(--fg-400)]">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-md">
            <span>
              {originals.length} originals, {selectedImage ? variations.filter(v => v.parentId === selectedImageId).length : '0'} variations
            </span>
            <span className="text-[var(--fg-300)]">
              {lastRefresh && `Last refresh: ${lastRefresh.toLocaleTimeString()}`}
              {autoRefresh && (
                <span className="ml-xs text-blue-400">
                  (next in {nextRefreshIn}s)
                </span>
              )}
            </span>
          </div>
          
          <div className="flex gap-md items-center">
            <label className="flex items-center gap-xs cursor-pointer hover:text-[var(--fg-600)]">
              <input
                type="checkbox"
                checked={autoRefresh}
                onChange={(e) => setAutoRefresh(e.target.checked)}
                className="w-3 h-3"
              />
              <span className="flex items-center gap-xs">
                Auto-refresh
                {autoRefresh && (
                  <span className="text-green-500 text-xs" title="Auto-refresh is active">
                    ●
                  </span>
                )}
              </span>
            </label>
            <button 
              onClick={loadImages}
              disabled={isRefreshing}
              className={`hover:text-[var(--fg-900)] transition-colors ${
                isRefreshing ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {isRefreshing ? '⏳ Refreshing...' : '🔄 Refresh'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}