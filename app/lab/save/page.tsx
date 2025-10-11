"use client";

import { useState, useEffect } from 'react';
import { VariationRec, ImageRec } from '@/lib/types';
import VariationPreviewModal from '@/components/VariationPreviewModal';
import Image from 'next/image';
import Link from 'next/link';
import { 
  Search, 
  Filter, 
  Grid3X3, 
  List, 
  Save as SaveIcon, 
  Clock,
  Experiment,
  Tag
} from 'lucide-react';

export default function SaveGeneratedImagesPage() {
  const [variations, setVariations] = useState<VariationRec[]>([]);
  const [originals, setOriginals] = useState<ImageRec[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSaved, setFilterSaved] = useState<'all' | 'saved' | 'unsaved'>('all');
  const [filterExperiment, setFilterExperiment] = useState<'all' | 'experiment' | 'manual'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [selectedVariation, setSelectedVariation] = useState<VariationRec | null>(null);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);

  // Load data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const response = await fetch('/api/images/index');
        if (response.ok) {
          const data = await response.json();
          setOriginals(data.originals || []);
          setVariations(data.variations || []);
        } else {
          throw new Error('Failed to load data');
        }
      } catch (error) {
        console.error('Failed to load gallery data:', error);
        setError('Failed to load generated images');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Filter variations
  const filteredVariations = variations.filter(variation => {
    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesSearch = 
        variation.prompt?.toLowerCase().includes(query) ||
        variation.id.toLowerCase().includes(query) ||
        variation.experimentId?.toLowerCase().includes(query);
      
      if (!matchesSearch) return false;
    }

    // Saved filter
    if (filterSaved !== 'all') {
      if (filterSaved === 'saved' && !variation.saved) return false;
      if (filterSaved === 'unsaved' && variation.saved) return false;
    }

    // Experiment filter
    if (filterExperiment !== 'all') {
      if (filterExperiment === 'experiment' && !variation.experimentId) return false;
      if (filterExperiment === 'manual' && variation.experimentId) return false;
    }

    return true;
  });

  // Sort by creation date (newest first)
  const sortedVariations = [...filteredVariations].sort((a, b) => b.createdAt - a.createdAt);

  const handleVariationClick = (variation: VariationRec) => {
    const index = sortedVariations.findIndex(v => v.id === variation.id);
    setSelectedVariation(variation);
    setSelectedIndex(index);
  };

  const handleCloseModal = () => {
    setSelectedVariation(null);
    setSelectedIndex(-1);
  };

  const handleNavigate = (direction: 'prev' | 'next') => {
    if (selectedIndex === -1) return;
    
    const newIndex = direction === 'prev' ? selectedIndex - 1 : selectedIndex + 1;
    if (newIndex >= 0 && newIndex < sortedVariations.length) {
      setSelectedIndex(newIndex);
      setSelectedVariation(sortedVariations[newIndex]);
    }
  };

  const handleSave = async (variation: VariationRec) => {
    try {
      const response = await fetch(`/api/variations/${variation.id}/save`, {
        method: 'PATCH'
      });
      
      if (response.ok) {
        const { variation: updatedVariation } = await response.json();
        setVariations(prev => 
          prev.map(v => v.id === variation.id ? updatedVariation : v)
        );
        
        // Update selected variation if it's the same
        if (selectedVariation?.id === variation.id) {
          setSelectedVariation(updatedVariation);
        }
      } else {
        console.error('Failed to save variation');
      }
    } catch (error) {
      console.error('Error saving variation:', error);
    }
  };

  const handleDelete = async (variationId: string) => {
    if (!confirm('Are you sure you want to delete this variation?')) return;
    
    try {
      const response = await fetch(`/api/variations/${variationId}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        setVariations(prev => prev.filter(v => v.id !== variationId));
        
        // Close modal if deleted variation was selected
        if (selectedVariation?.id === variationId) {
          handleCloseModal();
        }
      } else {
        console.error('Failed to delete variation');
      }
    } catch (error) {
      console.error('Error deleting variation:', error);
    }
  };

  const handleGenerateMore = (variation: VariationRec) => {
    // Navigate to lab with pre-filled parameters
    const params = new URLSearchParams({
      sourceId: variation.parentId,
      ...Object.fromEntries(
        Object.entries(variation.params || {}).map(([key, value]) => [key, String(value)])
      )
    });
    
    window.open(`/lab?${params.toString()}`, '_blank');
  };

  const handleCopyParams = (variation: VariationRec) => {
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
    // You could add a toast notification here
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

  const getParamChips = (variation: VariationRec) => {
    const chips = [];
    
    if (variation.steps) chips.push(`S:${variation.steps}`);
    if (variation.guidance_scale) chips.push(`CFG:${variation.guidance_scale}`);
    if (variation.denoise_strength) chips.push(`D:${variation.denoise_strength}`);
    if (variation.seed) chips.push(`Seed:${variation.seed}`);
    
    return chips.slice(0, 4); // Show max 4 chips
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading generated images...</div>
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
            <h1 className="text-3xl font-bold text-gray-900">Save Generated Images</h1>
            <p className="text-gray-600 mt-2">
              {sortedVariations.length} generated images • {variations.filter(v => v.saved).length} saved
            </p>
          </div>
          <div className="flex space-x-3">
            <Link
              href="/lab"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Open Lab
            </Link>
            <Link
              href="/lab/experiments"
              className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors"
            >
              Experiments
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
          <div className="flex flex-wrap items-center gap-4">
            {/* Search */}
            <div className="flex items-center gap-2">
              <Search size={16} className="text-gray-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search images..."
                className="px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Saved Filter */}
            <div className="flex items-center gap-2">
              <SaveIcon size={16} className="text-gray-500" />
              <select
                value={filterSaved}
                onChange={(e) => setFilterSaved(e.target.value as any)}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All</option>
                <option value="saved">Saved</option>
                <option value="unsaved">Unsaved</option>
              </select>
            </div>

            {/* Experiment Filter */}
            <div className="flex items-center gap-2">
              <Experiment size={16} className="text-gray-500" />
              <select
                value={filterExperiment}
                onChange={(e) => setFilterExperiment(e.target.value as any)}
                className="px-3 py-1 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All</option>
                <option value="experiment">From Experiments</option>
                <option value="manual">Manual</option>
              </select>
            </div>

            {/* View Mode */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded ${viewMode === 'grid' ? 'bg-blue-100 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
              >
                <Grid3X3 size={16} />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded ${viewMode === 'list' ? 'bg-blue-100 text-blue-600' : 'text-gray-600 hover:text-gray-900'}`}
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Results */}
        {sortedVariations.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg mb-4">No generated images found</div>
            <p className="text-gray-400 text-sm mb-6">
              {searchQuery || filterSaved !== 'all' || filterExperiment !== 'all'
                ? 'Try adjusting your filters'
                : 'Generate some variations in the Lab to see them here'
              }
            </p>
            <Link
              href="/lab"
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Open Lab
            </Link>
          </div>
        ) : (
          <>
            {viewMode === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                {sortedVariations.map((variation) => {
                  const original = getOriginal(variation.parentId);
                  const paramChips = getParamChips(variation);
                  
                  return (
                    <div
                      key={variation.id}
                      onClick={() => handleVariationClick(variation)}
                      className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden cursor-pointer hover:shadow-md transition-shadow group"
                    >
                      {/* Image */}
                      <div className="aspect-square bg-gray-100 relative">
                        <Image
                          src={variation.path}
                          alt={`Variation ${variation.id}`}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                        
                        {/* Status Badge */}
                        <div className="absolute top-2 left-2">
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
                        
                        {/* Experiment Badge */}
                        {variation.experimentId && (
                          <div className="absolute top-2 right-2">
                            <div className="bg-blue-500 text-white text-xs px-2 py-1 rounded-full">
                              Exp
                            </div>
                          </div>
                        )}
                      </div>
                      
                      {/* Info */}
                      <div className="p-3">
                        <div className="text-xs text-gray-500 mb-1">
                          {formatDate(variation.createdAt)}
                        </div>
                        
                        <div className="text-xs text-gray-600 mb-2 line-clamp-2">
                          {variation.prompt?.slice(0, 60)}...
                        </div>
                        
                        {/* Param Chips */}
                        <div className="flex flex-wrap gap-1 mb-2">
                          {paramChips.map((chip, index) => (
                            <span
                              key={index}
                              className="bg-gray-100 text-gray-600 text-xs px-1 py-0.5 rounded"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                        
                        <div className="flex justify-between items-center text-xs text-gray-400">
                          <span>{variation.width} × {variation.height}</span>
                          <span>Click to preview</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-lg shadow-sm border">
                {sortedVariations.map((variation) => {
                  const original = getOriginal(variation.parentId);
                  const paramChips = getParamChips(variation);
                  
                  return (
                    <div
                      key={variation.id}
                      onClick={() => handleVariationClick(variation)}
                      className="flex items-center p-4 border-b border-gray-100 hover:bg-gray-50 cursor-pointer last:border-b-0"
                    >
                      {/* Thumbnail */}
                      <div className="w-16 h-16 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                        <Image
                          src={variation.path}
                          alt={`Variation ${variation.id}`}
                          width={64}
                          height={64}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      
                      {/* Info */}
                      <div className="flex-1 ml-4">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-gray-900">
                            {variation.prompt?.slice(0, 50)}...
                          </span>
                          {variation.saved && (
                            <span className="bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded-full">
                              ✓ Saved
                            </span>
                          )}
                          {variation.experimentId && (
                            <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full">
                              Experiment
                            </span>
                          )}
                        </div>
                        
                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span>{formatDate(variation.createdAt)}</span>
                          <span>{variation.width} × {variation.height}</span>
                          <span>Seed: {variation.seed}</span>
                        </div>
                        
                        {/* Param Chips */}
                        <div className="flex flex-wrap gap-1 mt-1">
                          {paramChips.map((chip, index) => (
                            <span
                              key={index}
                              className="bg-gray-100 text-gray-600 text-xs px-1 py-0.5 rounded"
                            >
                              {chip}
                            </span>
                          ))}
                        </div>
                      </div>
                      
                      {/* Actions */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSave(variation);
                          }}
                          className={`px-3 py-1 text-xs rounded ${
                            variation.saved
                              ? 'bg-blue-100 text-blue-800 hover:bg-blue-200'
                              : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >
                          {variation.saved ? 'Unsave' : 'Save'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* Preview Modal */}
        {selectedVariation && (
          <VariationPreviewModal
            variation={selectedVariation}
            original={getOriginal(selectedVariation.parentId)}
            variations={sortedVariations}
            isOpen={true}
            onClose={handleCloseModal}
            onSave={handleSave}
            onDelete={handleDelete}
            onGenerateMore={handleGenerateMore}
            onCopyParams={handleCopyParams}
            onNavigate={handleNavigate}
            canNavigatePrev={selectedIndex > 0}
            canNavigateNext={selectedIndex < sortedVariations.length - 1}
          />
        )}
      </div>
    </div>
  );
}
