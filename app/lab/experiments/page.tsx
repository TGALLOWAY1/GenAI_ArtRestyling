"use client";

import { useState, useEffect } from 'react';
import { ExperimentRec, VariationRec, ImageRec } from '@/lib/types';
import VariationPreviewModal from '@/components/VariationPreviewModal';
import Image from 'next/image';
import Link from 'next/link';
import { 
  Play, 
  Pause, 
  Square, 
  Plus, 
  Settings, 
  BarChart3,
  Star,
  StarOff,
  Eye,
  Trash2,
  Copy,
  ExternalLink
} from 'lucide-react';

export default function ExperimentsPage() {
  const [experiments, setExperiments] = useState<ExperimentRec[]>([]);
  const [variations, setVariations] = useState<VariationRec[]>([]);
  const [originals, setOriginals] = useState<ImageRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [showMatrixBuilder, setShowMatrixBuilder] = useState(false);
  const [selectedExperiment, setSelectedExperiment] = useState<ExperimentRec | null>(null);
  const [selectedVariation, setSelectedVariation] = useState<VariationRec | null>(null);
  const [pinnedVariations, setPinnedVariations] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);

  // Matrix Builder State
  const [matrixForm, setMatrixForm] = useState({
    sourceId: '',
    name: '',
    prompts: [''],
    negative_prompt: '',
    grid: {
      denoise_strength: [] as number[],
      cfg_scale: [] as number[],
      steps: [] as number[],
      sampler: [] as string[],
      seed: [] as number[],
      width: [] as number[], // Default will be 512x512
      height: [] as number[], // Default will be 512x512
      ip_adapter_weight: [] as number[],
      clip_skip: [] as number[],
      controlnet: {
        type: 'lineart',
        weight: [] as number[]
      },
      loras: [] as Array<{ name: string; weights: number[] }>
    },
    maxConcurrency: 3
  });

  // Load data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [experimentsRes, imagesRes] = await Promise.all([
          fetch('/api/experiments'),
          fetch('/api/images/index')
        ]);

        if (experimentsRes.ok) {
          const experimentsData = await experimentsRes.json();
          setExperiments(experimentsData.experiments || []);
        }

        if (imagesRes.ok) {
          const imagesData = await imagesRes.json();
          setOriginals(imagesData.originals || []);
          setVariations(imagesData.variations || []);
        }
      } catch (error) {
        console.error('Failed to load data:', error);
        setError('Failed to load experiments');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Calculate total combinations
  const calculateCombinations = () => {
    let total = matrixForm.prompts.filter(p => p.trim()).length;
    
    if (matrixForm.grid.denoise_strength.length) total *= matrixForm.grid.denoise_strength.length;
    if (matrixForm.grid.cfg_scale.length) total *= matrixForm.grid.cfg_scale.length;
    if (matrixForm.grid.steps.length) total *= matrixForm.grid.steps.length;
    if (matrixForm.grid.sampler.length) total *= matrixForm.grid.sampler.length;
    if (matrixForm.grid.seed.length) total *= matrixForm.grid.seed.length;
    if (matrixForm.grid.width.length) total *= matrixForm.grid.width.length;
    if (matrixForm.grid.height.length) total *= matrixForm.grid.height.length;
    if (matrixForm.grid.ip_adapter_weight.length) total *= matrixForm.grid.ip_adapter_weight.length;
    if (matrixForm.grid.clip_skip.length) total *= matrixForm.grid.clip_skip.length;
    if (matrixForm.grid.controlnet.weight.length) total *= matrixForm.grid.controlnet.weight.length;
    if (matrixForm.grid.loras.length) {
      for (const lora of matrixForm.grid.loras) {
        total *= lora.weights.length;
      }
    }
    
    return total;
  };

  const handleCreateExperiment = async () => {
    if (!matrixForm.sourceId || !matrixForm.name || matrixForm.prompts.filter(p => p.trim()).length === 0) {
      alert('Please fill in required fields');
      return;
    }

    try {
      const response = await fetch('/api/experiments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...matrixForm,
          prompts: matrixForm.prompts.filter(p => p.trim())
        })
      });

      if (response.ok) {
        const { experiment } = await response.json();
        setExperiments(prev => [experiment, ...prev]);
        setShowMatrixBuilder(false);
        setMatrixForm({
          sourceId: '',
          name: '',
          prompts: [''],
          negative_prompt: '',
          grid: {
            denoise_strength: [],
            cfg_scale: [],
            steps: [],
            sampler: [],
            seed: [],
            width: [],
            height: [],
            ip_adapter_weight: [],
            clip_skip: [],
            controlnet: { type: 'lineart', weight: [] },
            loras: []
          },
          maxConcurrency: 3
        });
      } else {
        const errorData = await response.json();
        alert(`Failed to create experiment: ${errorData.error}`);
      }
    } catch (error) {
      console.error('Error creating experiment:', error);
      alert('Failed to create experiment');
    }
  };

  const handleRunExperiment = async (experiment: ExperimentRec) => {
    try {
      const response = await fetch(`/api/experiments/${experiment.id}/run`, {
        method: 'POST'
      });

      if (response.ok) {
        // Update experiment status
        setExperiments(prev => 
          prev.map(e => e.id === experiment.id ? { ...e, status: 'running' } : e)
        );
      } else {
        const errorData = await response.json();
        alert(`Failed to run experiment: ${errorData.error}`);
      }
    } catch (error) {
      console.error('Error running experiment:', error);
      alert('Failed to run experiment');
    }
  };

  const handleControlExperiment = async (experiment: ExperimentRec, action: 'pause' | 'resume' | 'stop') => {
    try {
      const response = await fetch(`/api/experiments/${experiment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: action === 'resume' ? 'resumed' : action })
      });

      if (response.ok) {
        const { experiment: updatedExperiment } = await response.json();
        setExperiments(prev => 
          prev.map(e => e.id === experiment.id ? updatedExperiment : e)
        );
      } else {
        const errorData = await response.json();
        alert(`Failed to ${action} experiment: ${errorData.error}`);
      }
    } catch (error) {
      console.error(`Error ${action}ing experiment:`, error);
      alert(`Failed to ${action} experiment`);
    }
  };

  const handlePinVariation = (variationId: string) => {
    setPinnedVariations(prev => {
      const newSet = new Set(prev);
      if (newSet.has(variationId)) {
        newSet.delete(variationId);
      } else {
        newSet.add(variationId);
      }
      return newSet;
    });
  };

  const handleSavePinned = async () => {
    const pinnedIds = Array.from(pinnedVariations);
    if (pinnedIds.length === 0) {
      alert('No variations pinned');
      return;
    }

    try {
      const promises = pinnedIds.map(id => 
        fetch(`/api/variations/${id}/save`, { method: 'PATCH' })
      );
      
      await Promise.all(promises);
      
      // Update variations
      setVariations(prev => 
        prev.map(v => pinnedIds.includes(v.id) ? { ...v, saved: true } : v)
      );
      
      // Clear pinned
      setPinnedVariations(new Set());
      
      alert(`Saved ${pinnedIds.length} variations`);
    } catch (error) {
      console.error('Error saving pinned variations:', error);
      alert('Failed to save variations');
    }
  };

  const getExperimentVariations = (experimentId: string) => {
    return variations.filter(v => v.experimentId === experimentId);
  };

  const getOriginal = (parentId: string) => {
    return originals.find(o => o.id === parentId);
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'queued': return 'bg-yellow-100 text-yellow-800';
      case 'running': return 'bg-blue-100 text-blue-800';
      case 'paused': return 'bg-orange-100 text-orange-800';
      case 'stopped': return 'bg-red-100 text-red-800';
      case 'done': return 'bg-green-100 text-green-800';
      case 'error': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading experiments...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-red-600 text-lg mb-4">{error}</div>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Experiments & Sweeps</h1>
            <p className="text-gray-600 mt-2">
              {experiments.length} experiments • {variations.filter(v => v.experimentId).length} generated variations
            </p>
          </div>
          <div className="flex space-x-3">
            <button
              onClick={() => setShowMatrixBuilder(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors flex items-center gap-2"
            >
              <Plus size={16} />
              New Experiment
            </button>
            <Link
              href="/lab/save"
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors"
            >
              Save Generated Images
            </Link>
            <Link
              href="/lab"
              className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Open Lab
            </Link>
          </div>
        </div>

        {/* Matrix Builder Modal */}
        {showMatrixBuilder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black bg-opacity-50" onClick={() => setShowMatrixBuilder(false)} />
            <div className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <h2 className="text-xl font-semibold mb-4">Create Parameter Matrix Experiment</h2>
                
                {/* Basic Info */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Source Image *
                    </label>
                    <select
                      value={matrixForm.sourceId}
                      onChange={(e) => setMatrixForm(prev => ({ ...prev, sourceId: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select source image...</option>
                      {originals.map(original => (
                        <option key={original.id} value={original.id}>
                          {original.id} ({original.width}×{original.height})
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Experiment Name *
                    </label>
                    <input
                      type="text"
                      value={matrixForm.name}
                      onChange={(e) => setMatrixForm(prev => ({ ...prev, name: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="e.g., Style vs Structure Test"
                    />
                  </div>
                </div>

                {/* Prompts */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Prompt Candidates *
                  </label>
                  <div className="space-y-2">
                    {matrixForm.prompts.map((prompt, index) => (
                      <div key={index} className="flex gap-2">
                        <textarea
                          value={prompt}
                          onChange={(e) => {
                            const newPrompts = [...matrixForm.prompts];
                            newPrompts[index] = e.target.value;
                            setMatrixForm(prev => ({ ...prev, prompts: newPrompts }));
                          }}
                          className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="Enter prompt candidate..."
                          rows={2}
                        />
                        <button
                          onClick={() => {
                            const newPrompts = matrixForm.prompts.filter((_, i) => i !== index);
                            setMatrixForm(prev => ({ ...prev, prompts: newPrompts }));
                          }}
                          className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-md"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => setMatrixForm(prev => ({ ...prev, prompts: [...prev.prompts, ''] }))}
                      className="px-3 py-2 text-blue-600 hover:bg-blue-50 rounded-md"
                    >
                      + Add Prompt
                    </button>
                  </div>
                </div>

                {/* Negative Prompt */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Negative Prompt
                  </label>
                  <textarea
                    value={matrixForm.negative_prompt}
                    onChange={(e) => setMatrixForm(prev => ({ ...prev, negative_prompt: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="text, watermark, signature..."
                    rows={2}
                  />
                </div>

                {/* Parameter Grid */}
                <div className="grid grid-cols-2 gap-4 mb-6">
                  {/* Denoise Strength */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Denoise Strength
                    </label>
                    <input
                      type="text"
                      value={matrixForm.grid.denoise_strength.join(', ')}
                      onChange={(e) => {
                        const values = e.target.value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v));
                        setMatrixForm(prev => ({ 
                          ...prev, 
                          grid: { ...prev.grid, denoise_strength: values }
                        }));
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0.35, 0.55, 0.75"
                    />
                  </div>

                  {/* CFG Scale */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      CFG Scale
                    </label>
                    <input
                      type="text"
                      value={matrixForm.grid.cfg_scale.join(', ')}
                      onChange={(e) => {
                        const values = e.target.value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v));
                        setMatrixForm(prev => ({ 
                          ...prev, 
                          grid: { ...prev.grid, cfg_scale: values }
                        }));
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="3.5, 5.0, 7.0"
                    />
                  </div>

                  {/* Steps */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Steps
                    </label>
                    <input
                      type="text"
                      value={matrixForm.grid.steps.join(', ')}
                      onChange={(e) => {
                        const values = e.target.value.split(',').map(v => parseInt(v.trim())).filter(v => !isNaN(v));
                        setMatrixForm(prev => ({ 
                          ...prev, 
                          grid: { ...prev.grid, steps: values }
                        }));
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="22, 30"
                    />
                  </div>

                  {/* IP Adapter Weight */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      IP Adapter Weight
                    </label>
                    <input
                      type="text"
                      value={matrixForm.grid.ip_adapter_weight.join(', ')}
                      onChange={(e) => {
                        const values = e.target.value.split(',').map(v => parseFloat(v.trim())).filter(v => !isNaN(v));
                        setMatrixForm(prev => ({ 
                          ...prev, 
                          grid: { ...prev.grid, ip_adapter_weight: values }
                        }));
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="0.45, 0.65"
                    />
                  </div>
                </div>

                {/* Concurrency */}
                <div className="mb-6">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Max Concurrency
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={matrixForm.maxConcurrency}
                    onChange={(e) => setMatrixForm(prev => ({ ...prev, maxConcurrency: parseInt(e.target.value) }))}
                    className="w-32 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Combination Count */}
                <div className="mb-6 p-4 bg-blue-50 rounded-lg">
                  <div className="text-sm text-blue-800">
                    <strong>Total Combinations: {calculateCombinations()}</strong>
                    <div className="text-xs text-blue-600 mt-1">
                      This will generate {calculateCombinations()} images across all parameter combinations
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3">
                  <button
                    onClick={() => setShowMatrixBuilder(false)}
                    className="px-4 py-2 text-gray-600 hover:text-gray-900"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleCreateExperiment}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                  >
                    Create Experiment
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Experiments List */}
        {experiments.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg mb-4">No experiments yet</div>
            <p className="text-gray-400 text-sm mb-6">
              Create your first parameter matrix experiment to get started
            </p>
            <button
              onClick={() => setShowMatrixBuilder(true)}
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Create Experiment
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {experiments.map((experiment) => {
              const experimentVariations = getExperimentVariations(experiment.id);
              const original = getOriginal(experiment.sourceId);
              
              return (
                <div key={experiment.id} className="bg-white rounded-lg shadow-sm border p-6">
                  {/* Experiment Header */}
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{experiment.name}</h3>
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <span>Created: {formatDate(experiment.createdAt)}</span>
                        <span>Progress: {experiment.totalCompleted}/{experiment.totalPlanned}</span>
                        <span className={`px-2 py-1 rounded-full text-xs ${getStatusColor(experiment.status)}`}>
                          {experiment.status}
                        </span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2">
                      {experiment.status === 'queued' && (
                        <button
                          onClick={() => handleRunExperiment(experiment)}
                          className="flex items-center gap-2 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                        >
                          <Play size={16} />
                          Run
                        </button>
                      )}
                      
                      {experiment.status === 'running' && (
                        <>
                          <button
                            onClick={() => handleControlExperiment(experiment, 'pause')}
                            className="flex items-center gap-2 px-3 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700"
                          >
                            <Pause size={16} />
                            Pause
                          </button>
                          <button
                            onClick={() => handleControlExperiment(experiment, 'stop')}
                            className="flex items-center gap-2 px-3 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                          >
                            <Square size={16} />
                            Stop
                          </button>
                        </>
                      )}
                      
                      {experiment.status === 'paused' && (
                        <button
                          onClick={() => handleControlExperiment(experiment, 'resume')}
                          className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                        >
                          <Play size={16} />
                          Resume
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-4">
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${(experiment.totalCompleted / experiment.totalPlanned) * 100}%` }}
                      />
                    </div>
                    <div className="text-xs text-gray-600 mt-1">
                      {Math.round((experiment.totalCompleted / experiment.totalPlanned) * 100)}% complete
                    </div>
                  </div>

                  {/* Results Grid */}
                  {experimentVariations.length > 0 && (
                    <div className="mt-6">
                      <div className="flex items-center justify-between mb-4">
                        <h4 className="text-md font-semibold text-gray-900">
                          Results ({experimentVariations.length})
                        </h4>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={handleSavePinned}
                            disabled={pinnedVariations.size === 0}
                            className="flex items-center gap-2 px-3 py-1 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
                          >
                            Save Pinned ({pinnedVariations.size})
                          </button>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        {experimentVariations.map((variation) => (
                          <div
                            key={variation.id}
                            className="relative bg-gray-100 rounded-lg overflow-hidden group"
                          >
                            <div className="aspect-square relative">
                              <Image
                                src={variation.path}
                                alt={`Variation ${variation.id}`}
                                fill
                                className="object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                              
                              {/* Pin Button */}
                              <button
                                onClick={() => handlePinVariation(variation.id)}
                                className="absolute top-2 left-2 p-1 bg-black bg-opacity-50 text-white rounded hover:bg-opacity-70"
                              >
                                {pinnedVariations.has(variation.id) ? (
                                  <Star size={14} className="text-yellow-400 fill-current" />
                                ) : (
                                  <StarOff size={14} />
                                )}
                              </button>
                              
                              {/* Preview Button */}
                              <button
                                onClick={() => setSelectedVariation(variation)}
                                className="absolute top-2 right-2 p-1 bg-black bg-opacity-50 text-white rounded hover:bg-opacity-70 opacity-0 group-hover:opacity-100 transition-opacity"
                              >
                                <Eye size={14} />
                              </button>
                              
                              {/* Status Badge */}
                              <div className="absolute bottom-2 left-2">
                                {variation.saved ? (
                                  <div className="bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                                    ✓ Saved
                                  </div>
                                ) : (
                                  <div className="bg-gray-500 text-white text-xs px-2 py-1 rounded-full">
                                    Draft
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            {/* Info */}
                            <div className="p-2">
                              <div className="text-xs text-gray-600 truncate">
                                Seed: {variation.seed}
                              </div>
                              <div className="text-xs text-gray-500">
                                {variation.width}×{variation.height}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Preview Modal */}
        {selectedVariation && (
          <VariationPreviewModal
            variation={selectedVariation}
            original={getOriginal(selectedVariation.parentId)}
            variations={variations}
            isOpen={true}
            onClose={() => setSelectedVariation(null)}
            onSave={async (variation) => {
              try {
                const response = await fetch(`/api/variations/${variation.id}/save`, {
                  method: 'PATCH'
                });
                if (response.ok) {
                  const { variation: updatedVariation } = await response.json();
                  setVariations(prev => 
                    prev.map(v => v.id === variation.id ? updatedVariation : v)
                  );
                  setSelectedVariation(updatedVariation);
                }
              } catch (error) {
                console.error('Error saving variation:', error);
              }
            }}
            onDelete={async (variationId) => {
              if (!confirm('Are you sure you want to delete this variation?')) return;
              
              try {
                const response = await fetch(`/api/variations/${variationId}`, {
                  method: 'DELETE'
                });
                if (response.ok) {
                  setVariations(prev => prev.filter(v => v.id !== variationId));
                  setSelectedVariation(null);
                }
              } catch (error) {
                console.error('Error deleting variation:', error);
              }
            }}
            onGenerateMore={(variation) => {
              const params = new URLSearchParams({
                sourceId: variation.parentId,
                ...Object.fromEntries(
                  Object.entries(variation.params || {}).map(([key, value]) => [key, String(value)])
                )
              });
              window.open(`/lab?${params.toString()}`, '_blank');
            }}
            onCopyParams={(variation) => {
              const params = {
                prompt: variation.prompt,
                negative_prompt: variation.negative_prompt,
                seed: variation.seed,
                steps: variation.steps,
                guidance_scale: variation.guidance_scale,
                denoise_strength: variation.denoise_strength,
                sampler: variation.sampler,
                ip_adapter_weight: variation.ip_adapter_weight,
                clip_skip: variation.clip_skip,
                controlnet: variation.controlnet,
                width: variation.width_used,
                height: variation.height_used
              };
              navigator.clipboard.writeText(JSON.stringify(params, null, 2));
            }}
          />
        )}
      </div>
    </div>
  );
}
