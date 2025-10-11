"use client";

import { useState, useEffect } from 'react';
import { VariationRec, ImageRec } from '@/lib/types';
import Image from 'next/image';
import MetricsPanel from './MetricsPanel';
import { X, ZoomIn, ZoomOut, RotateCcw, Save, Trash2, Copy, ExternalLink, ChevronLeft, ChevronRight, BarChart3 } from 'lucide-react';

interface VariationPreviewModalProps {
  variation: VariationRec;
  original?: ImageRec;
  variations: VariationRec[];
  isOpen: boolean;
  onClose: () => void;
  onSave: (variation: VariationRec) => void;
  onDelete: (variationId: string) => void;
  onGenerateMore: (variation: VariationRec) => void;
  onCopyParams: (variation: VariationRec) => void;
  onNavigate?: (direction: 'prev' | 'next') => void;
  canNavigatePrev?: boolean;
  canNavigateNext?: boolean;
}

export default function VariationPreviewModal({
  variation,
  original,
  variations,
  isOpen,
  onClose,
  onSave,
  onDelete,
  onGenerateMore,
  onCopyParams,
  onNavigate,
  canNavigatePrev = false,
  canNavigateNext = false
}: VariationPreviewModalProps) {
  const [zoom, setZoom] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState({ x: 0, y: 0 });
  const [showABCompare, setShowABCompare] = useState(false);
  const [compareSlider, setCompareSlider] = useState(50);
  const [activeTab, setActiveTab] = useState<'details' | 'compare' | 'metrics'>('details');
  const [imageError, setImageError] = useState(false);
  const [showMetrics, setShowMetrics] = useState(false);

  // Reset state when modal opens/closes or variation changes
  useEffect(() => {
    if (isOpen) {
      setZoom(1);
      setPanOffset({ x: 0, y: 0 });
      setShowABCompare(false);
      setCompareSlider(50);
      setActiveTab('details');
      setImageError(false);
      setShowMetrics(false);
    }
  }, [isOpen, variation.id]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'Escape':
          onClose();
          break;
        case 'ArrowLeft':
          if (onNavigate && canNavigatePrev) {
            onNavigate('prev');
          }
          break;
        case 'ArrowRight':
          if (onNavigate && canNavigateNext) {
            onNavigate('next');
          }
          break;
        case '+':
        case '=':
          e.preventDefault();
          setZoom(prev => Math.min(prev * 1.2, 5));
          break;
        case '-':
          e.preventDefault();
          setZoom(prev => Math.max(prev / 1.2, 0.1));
          break;
        case '0':
          e.preventDefault();
          setZoom(1);
          setPanOffset({ x: 0, y: 0 });
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onNavigate, canNavigatePrev, canNavigateNext, onClose]);

  const handleZoomIn = () => setZoom(prev => Math.min(prev * 1.2, 5));
  const handleZoomOut = () => setZoom(prev => Math.max(prev / 1.2, 0.1));
  const handleResetZoom = () => {
    setZoom(1);
    setPanOffset({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsPanning(true);
      setLastPanPoint({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning && zoom > 1) {
      const deltaX = e.clientX - lastPanPoint.x;
      const deltaY = e.clientY - lastPanPoint.y;
      setPanOffset(prev => ({
        x: prev.x + deltaX,
        y: prev.y + deltaY
      }));
      setLastPanPoint({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  const handleDoubleClick = () => {
    if (zoom > 1) {
      handleResetZoom();
    } else {
      setZoom(2);
    }
  };

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getParamValue = (key: string) => {
    return (variation as any)[key] || variation.params?.[key] || 'N/A';
  };

  const renderParameterSection = (title: string, params: Record<string, any>) => {
    return (
      <div className="mb-6">
        <h4 className="text-sm font-semibold text-gray-900 mb-3">{title}</h4>
        <div className="space-y-2">
          {Object.entries(params).map(([key, value]) => (
            <div key={key} className="flex justify-between text-sm">
              <span className="text-gray-600 capitalize">{key.replace(/_/g, ' ')}:</span>
              <span className="text-gray-900 font-mono text-xs">{String(value)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black bg-opacity-75"
        onClick={onClose}
      />
      
      {/* Modal */}
      <div className="relative bg-white rounded-lg shadow-xl max-w-7xl w-full mx-4 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-gray-900">
              Variation Preview
            </h2>
            {variation.saved && (
              <span className="bg-green-100 text-green-800 text-xs px-2 py-1 rounded-full">
                ✓ Saved
              </span>
            )}
            {variation.experimentId && (
              <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">
                Experiment: {variation.experimentId.slice(-8)}
              </span>
            )}
          </div>
          
          <div className="flex items-center gap-2">
            {/* Navigation */}
            {onNavigate && (
              <div className="flex items-center gap-1">
                <button
                  onClick={() => onNavigate('prev')}
                  disabled={!canNavigatePrev}
                  className="p-2 text-gray-600 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  onClick={() => onNavigate('next')}
                  disabled={!canNavigateNext}
                  className="p-2 text-gray-600 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={20} />
                </button>
              </div>
            )}
            
            {/* Zoom Controls */}
            <div className="flex items-center gap-1 border rounded-lg p-1">
              <button
                onClick={handleZoomOut}
                className="p-1 text-gray-600 hover:text-gray-900"
              >
                <ZoomOut size={16} />
              </button>
              <span className="text-xs text-gray-600 px-2">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={handleZoomIn}
                className="p-1 text-gray-600 hover:text-gray-900"
              >
                <ZoomIn size={16} />
              </button>
              <button
                onClick={handleResetZoom}
                className="p-1 text-gray-600 hover:text-gray-900"
              >
                <RotateCcw size={16} />
              </button>
            </div>
            
            <button
              onClick={onClose}
              className="p-2 text-gray-600 hover:text-gray-900"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Image */}
          <div className="flex-1 flex items-center justify-center bg-gray-100 relative overflow-hidden">
            {imageError ? (
              <div className="text-center text-gray-500">
                <div className="text-4xl mb-4">📷</div>
                <div>Image failed to load</div>
                <div className="text-sm mt-2">{variation.path}</div>
              </div>
            ) : (
              <div
                className="relative cursor-move select-none"
                style={{
                  transform: `scale(${zoom}) translate(${panOffset.x / zoom}px, ${panOffset.y / zoom}px)`,
                  transformOrigin: 'center center'
                }}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onDoubleClick={handleDoubleClick}
              >
                <Image
                  src={variation.path}
                  alt={`Variation ${variation.id}`}
                  width={variation.width}
                  height={variation.height}
                  className="max-w-full max-h-full object-contain"
                  onError={() => setImageError(true)}
                />
              </div>
            )}
            
            {/* Zoom hint */}
            {zoom > 1 && (
              <div className="absolute bottom-4 left-4 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                Drag to pan • Double-click to reset
              </div>
            )}
          </div>

          {/* Right: Details */}
          <div className="w-96 border-l bg-white flex flex-col">
            {/* Tabs */}
            <div className="flex border-b">
              <button
                onClick={() => setActiveTab('details')}
                className={`flex-1 px-4 py-2 text-sm font-medium ${
                  activeTab === 'details'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Details
              </button>
              {original && (
                <button
                  onClick={() => setActiveTab('compare')}
                  className={`flex-1 px-4 py-2 text-sm font-medium ${
                    activeTab === 'compare'
                      ? 'text-blue-600 border-b-2 border-blue-600'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Compare
                </button>
              )}
              <button
                onClick={() => setActiveTab('metrics')}
                className={`flex-1 px-4 py-2 text-sm font-medium ${
                  activeTab === 'metrics'
                    ? 'text-blue-600 border-b-2 border-blue-600'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Metrics
              </button>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-4">
              {activeTab === 'details' && (
                <div className="space-y-6">
                  {/* Basic Info */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 mb-3">Basic Info</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Created:</span>
                        <span className="text-gray-900">{formatDate(variation.createdAt)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Dimensions:</span>
                        <span className="text-gray-900">{variation.width} × {variation.height}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Format:</span>
                        <span className="text-gray-900">{variation.mime}</span>
                      </div>
                    </div>
                  </div>

                  {/* Prompts */}
                  {renderParameterSection('Prompts', {
                    prompt: variation.prompt || getParamValue('prompt'),
                    negative_prompt: variation.negative_prompt || getParamValue('negative_prompt') || 'None'
                  })}

                  {/* Generation Parameters */}
                  {renderParameterSection('Generation', {
                    seed: variation.seed || getParamValue('seed'),
                    steps: variation.steps || getParamValue('steps'),
                    guidance_scale: variation.guidance_scale || getParamValue('guidance_scale'),
                    denoise_strength: variation.denoise_strength || getParamValue('denoise_strength'),
                    sampler: variation.sampler || getParamValue('sampler') || 'dpmpp_2m'
                  })}

                  {/* Style Parameters */}
                  {renderParameterSection('Style', {
                    ip_adapter_weight: variation.ip_adapter_weight || getParamValue('ip_adapter_weight'),
                    clip_skip: variation.clip_skip || getParamValue('clip_skip'),
                    controlnet_type: variation.controlnet?.type || getParamValue('controlnet_type') || 'none',
                    controlnet_weight: variation.controlnet?.weight || getParamValue('controlnet_weight') || 0
                  })}

                  {/* Model Info */}
                  {renderParameterSection('Model', {
                    model: variation.model || getParamValue('model') || 'Default',
                    checkpoint: variation.checkpoint || getParamValue('checkpoint') || 'Default',
                    vae: variation.vae || getParamValue('vae') || 'Default'
                  })}

                  {/* Hashes */}
                  {(variation.paramHash || variation.promptHash) && (
                    <div>
                      <h4 className="text-sm font-semibold text-gray-900 mb-3">Hashes</h4>
                      <div className="space-y-2 text-sm">
                        {variation.paramHash && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Params:</span>
                            <span className="text-gray-900 font-mono text-xs">{variation.paramHash}</span>
                          </div>
                        )}
                        {variation.promptHash && (
                          <div className="flex justify-between">
                            <span className="text-gray-600">Prompt:</span>
                            <span className="text-gray-900 font-mono text-xs">{variation.promptHash}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'compare' && original && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-gray-900">A/B Compare</h4>
                    <button
                      onClick={() => setShowABCompare(!showABCompare)}
                      className={`px-3 py-1 text-xs rounded ${
                        showABCompare
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {showABCompare ? 'Hide' : 'Show'} Compare
                    </button>
                  </div>

                  {showABCompare && (
                    <div className="space-y-4">
                      <div className="relative h-64 bg-gray-100 rounded-lg overflow-hidden">
                        <div className="absolute inset-0 flex">
                          {/* Original */}
                          <div 
                            className="flex-1 relative"
                            style={{ width: `${compareSlider}%` }}
                          >
                            <Image
                              src={original.path}
                              alt="Original"
                              fill
                              className="object-cover"
                            />
                            <div className="absolute top-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                              Original
                            </div>
                          </div>
                          
                          {/* Variation */}
                          <div 
                            className="flex-1 relative"
                            style={{ width: `${100 - compareSlider}%` }}
                          >
                            <Image
                              src={variation.path}
                              alt="Variation"
                              fill
                              className="object-cover"
                            />
                            <div className="absolute top-2 right-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                              Variation
                            </div>
                          </div>
                        </div>
                        
                        {/* Slider */}
                        <div className="absolute inset-0 flex items-center justify-center">
                          <input
                            type="range"
                            min="0"
                            max="100"
                            value={compareSlider}
                            onChange={(e) => setCompareSlider(Number(e.target.value))}
                            className="w-full h-2 bg-transparent appearance-none cursor-pointer"
                            style={{
                              background: `linear-gradient(to right, transparent ${compareSlider}%, #3b82f6 ${compareSlider}%, #3b82f6 ${compareSlider}%, transparent ${compareSlider}%)`
                            }}
                          />
                        </div>
                      </div>
                      
                      <div className="text-xs text-gray-600 text-center">
                        Drag slider to compare • {compareSlider}% original, {100 - compareSlider}% variation
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'metrics' && (
                <div className="space-y-4">
                  <div className="text-center">
                    <div className="mb-4">
                      <BarChart3 size={48} className="text-blue-600 mx-auto mb-2" />
                      <h3 className="text-lg font-semibold text-gray-900">Variation Metrics</h3>
                      <p className="text-sm text-gray-600">
                        Analyze style similarity and structural change
                      </p>
                    </div>
                    
                    <button
                      onClick={() => setShowMetrics(true)}
                      className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 mx-auto"
                    >
                      <BarChart3 size={16} />
                      Open Metrics Panel
                    </button>
                    
                    <div className="mt-4 text-xs text-gray-500">
                      Compare this variation against the original image to measure:
                      <ul className="mt-2 space-y-1 text-left">
                        <li>• <strong>Style Similarity:</strong> Color, texture, artistic approach</li>
                        <li>• <strong>Structural Change:</strong> Form, composition, layout</li>
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="border-t p-4 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onSave(variation)}
                  className={`flex items-center justify-center gap-2 px-3 py-2 text-sm rounded ${
                    variation.saved
                      ? 'bg-blue-100 text-blue-800 hover:bg-blue-200'
                      : 'bg-green-100 text-green-800 hover:bg-green-200'
                  }`}
                >
                  <Save size={16} />
                  {variation.saved ? 'Unsave' : 'Save'}
                </button>
                
                <button
                  onClick={() => onCopyParams(variation)}
                  className="flex items-center justify-center gap-2 px-3 py-2 text-sm bg-gray-100 text-gray-800 hover:bg-gray-200 rounded"
                >
                  <Copy size={16} />
                  Copy Params
                </button>
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onGenerateMore(variation)}
                  className="flex items-center justify-center gap-2 px-3 py-2 text-sm bg-purple-100 text-purple-800 hover:bg-purple-200 rounded"
                >
                  <ExternalLink size={16} />
                  Generate More
                </button>
                
                <button
                  onClick={() => onDelete(variation.id)}
                  className="flex items-center justify-center gap-2 px-3 py-2 text-sm bg-red-100 text-red-800 hover:bg-red-200 rounded"
                >
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Metrics Panel */}
      <MetricsPanel
        variation={variation}
        original={original}
        isOpen={showMetrics}
        onClose={() => setShowMetrics(false)}
      />
    </div>
  );
}
