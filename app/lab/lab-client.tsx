"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ImageRec, VariationRec } from "@/lib/types";
import LabGallery from "@/components/lab/LabGallery";
import LabPreview from "@/components/lab/LabPreview";
import LabGenerate from "@/components/lab/LabGenerate";
import { getVariationsForOriginal, toggleVariationSaved, deleteVariation } from "@/lib/manifest";
import { GenerationManager, GenerationProgress } from "@/lib/generation-manager";

interface LabClientProps {
  images: ImageRec[];
}

function LabContent({ images }: LabClientProps) {
  const searchParams = useSearchParams();
  const heroId = searchParams.get("heroId");
  
  // Auto-select first image if no heroId in URL and images exist
  const initialImageId = heroId || (images.length > 0 ? images[0].id : null);
  const initialImage = initialImageId ? images.find(img => img.id === initialImageId) || null : null;
  
  const [selectedImage, setSelectedImage] = useState<ImageRec | null>(initialImage);
  const [variations, setVariations] = useState<VariationRec[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comfyStatus, setComfyStatus] = useState<{ ok: boolean; url: string } | null>(null);
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);
  
  // Progress tracking using generation manager
  const [generationProgress, setGenerationProgress] = useState<GenerationProgress>({
    current: 0,
    total: 0,
    message: '',
    started: false,
    cancelled: false
  });

  // Check ComfyUI status on mount
  useEffect(() => {
    const checkComfyStatus = async () => {
      try {
        const response = await fetch('/api/health/comfy');
        const data = await response.json();
        setComfyStatus(data);
      } catch (error) {
        console.error('Failed to check ComfyUI status:', error);
        setComfyStatus({ ok: false, url: 'http://127.0.0.1:8188' });
      }
    };
    checkComfyStatus();
  }, []);

  // Load variations when selected image changes
  useEffect(() => {
    const loadVariations = async () => {
      if (selectedImage) {
        try {
          const response = await fetch(`/api/variations?parentId=${selectedImage.id}`);
          if (response.ok) {
            const data = await response.json();
            setVariations(data.variations || []);
          }
        } catch (error) {
          console.error('Failed to load variations:', error);
        }
      } else {
        setVariations([]);
      }
    };
    loadVariations();
  }, [selectedImage]);

  // Emergency cleanup on unmount
  useEffect(() => {
    return () => {
      if (currentGenerationId) {
        GenerationManager.cancelGeneration(currentGenerationId).catch(console.error);
      }
    };
  }, [currentGenerationId]);

  const handleImageSelect = (image: ImageRec) => {
    setSelectedImage(image);
  };

  const handleStopGeneration = async () => {
    if (currentGenerationId) {
      try {
        const success = await GenerationManager.cancelGeneration(currentGenerationId);
        if (success) {
          setIsGenerating(false);
          setCurrentGenerationId(null);
          setError('Generation cancelled by user');
          setGenerationProgress(prev => ({ ...prev, cancelled: true, message: 'Cancelled by user' }));
        } else {
          setError('Failed to cancel generation');
        }
      } catch (error) {
        console.error('Error cancelling generation:', error);
        setError('Failed to cancel generation');
      }
    }
  };

  const handleGenerate = async (params: any) => {
    if (!selectedImage) return;
    
    setIsGenerating(true);
    setError(null);
    setGenerationProgress({ 
      current: 0, 
      total: 0, 
      message: 'Starting generation...',
      started: false,
      cancelled: false
    });
    
    try {
      const generationId = await GenerationManager.startGeneration({
        sourceId: selectedImage.id,
        prompt: params.prompt,
        negative_prompt: params.negative_prompt,
        batch: 1,
        params: {
          prompt: params.prompt,
          negative_prompt: params.negative_prompt,
          width: params.width || 1024,
          height: params.height || 1024,
          steps: params.steps,
          guidance_scale: params.guidance_scale,
          denoise_strength: params.denoise_strength,
          seed: params.seed,
          ip_adapter_weight: params.ip_adapter_weight,
          sampler: params.sampler || "dpmpp_2m",
          clip_skip: params.clip_skip,
          controlnet: params.controlnet,
          loras: params.loras,
          upscaler: params.upscaler
        }
      }, (progress) => {
        // Progress callback
        setGenerationProgress(progress);
      }, (variations) => {
        // Completion callback
        console.log('Generation completed with variations:', variations);
        
        // Reload variations from server
        const loadVariations = async () => {
          try {
            const response = await fetch(`/api/variations?parentId=${selectedImage?.id}`);
            if (response.ok) {
              const data = await response.json();
              setVariations(data.variations || []);
            }
          } catch (error) {
            console.error('Failed to reload variations:', error);
          }
        };
        loadVariations();
        
        setTimeout(() => {
          setGenerationProgress({
            current: 0,
            total: 0,
            message: 'Completed',
            started: false,
            cancelled: false
          });
        }, 2000);
      }, (error) => {
        // Error callback
        setError(error.message);
      });
      
      setCurrentGenerationId(generationId);
      
    } catch (error) {
      console.error('Generation failed:', error);
      
      // Show helpful error messages
      if (error instanceof Error) {
        if (error.message.includes('busy')) {
          setError('Generation server is busy. Please wait and try again.');
        } else if (error.message.includes('ComfyUI')) {
          setError('ComfyUI is not responding. Please check if it\'s running.');
        } else {
          setError(error.message);
        }
      } else {
        setError('Generation failed');
      }
    } finally {
      setIsGenerating(false);
      setCurrentGenerationId(null);
      setTimeout(() => {
        setGenerationProgress(prev => ({
          ...prev,
          current: prev.cancelled ? prev.current : prev.current,
          message: prev.cancelled ? 'Cancelled' : prev.message || '',
          cancelled: false
        }));
      }, 3000); // Keep progress for 3 seconds
    }
  };

  const handleExperiment = async (params: any) => {
    if (!selectedImage) return;
    
    setIsGenerating(true);
    setError(null);
    
    try {
      // Use generation manager for experiments too
      const generationId = await GenerationManager.startGeneration({
        sourceId: selectedImage.id,
        prompt: params.prompts?.[0] || params.prompt || 'experiment',
        negative_prompt: params.negative_prompt,
        batch: params.grid?.rows * params.grid?.cols || 1,
        params: {
          prompt: params.prompts?.[0] || params.prompt,
          negative_prompt: params.negative_prompt,
          width: 512,
          height: 512,
          steps: 20,
          guidance_scale: 7.5,
          denoise_strength: 0.65
        }
      }, (progress) => {
        setGenerationProgress({
          current: progress.current,
          total: progress.total,
          message: progress.message,
          started: progress.started,
          cancelled: progress.cancelled
        });
      }, (variations) => {
        console.log('Experiment completed with variations:', variations);
        
        // Reload variations
        const loadVariations = async () => {
          try {
            const response = await fetch(`/api/variations?parentId=${selectedImage?.id}`);
            if (response.ok) {
              const data = await response.json();
              setVariations(data.variations || []);
            }
          } catch (error) {
            console.error('Failed to reload variations:', error);
          }
        };
        loadVariations();
      }, (error) => {
        setError(error.message);
      });
      
      setCurrentGenerationId(generationId);
      
    } catch (error) {
      console.error('Experiment failed:', error);
      setError(error instanceof Error ? error.message : 'Experiment failed');
    } finally {
      setIsGenerating(false);
      setCurrentGenerationId(null);
    }
  };

  const handleVariationAction = async (action: string, variation: VariationRec) => {
    try {
      switch (action) {
        case 'save':
          const response = await fetch(`/api/variations/${variation.id}/toggle-saved`, {
            method: 'POST'
          });
          if (response.ok) {
            // Reload variations
            const variationsResponse = await fetch(`/api/variations?parentId=${selectedImage?.id}`);
            if (variationsResponse.ok) {
              const variationsData = await variationsResponse.json();
              setVariations(variationsData.variations || []);
            }
          }
          break;
          
        case 'delete':
          const deleteResponse = await fetch(`/api/variations/${variation.id}`, {
            method: 'DELETE'
          });
          if (deleteResponse.ok) {
            // Reload variations
            const variationsResponse = await fetch(`/api/variations?parentId=${selectedImage?.id}`);
            if (variationsResponse.ok) {
              const variationsData = await variationsResponse.json();
              setVariations(variationsData.variations || []);
            }
          }
          break;
          
        case 'regenerate':
          // TODO: Implement regeneration with same parameters
          alert('Regeneration feature coming soon');
          break;
      }
    } catch (error) {
      console.error('Variation action failed:', error);
      setError(error instanceof Error ? error.message : 'Action failed');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">🧪 Lab - Image Variation Generator</h1>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${comfyStatus?.ok ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-sm text-gray-600">
                ComfyUI: {comfyStatus?.ok ? 'Connected' : 'Disconnected'}
              </span>
              {comfyStatus && (
                <span className="text-xs text-gray-500">({comfyStatus.url})</span>
              )}
            </div>
            
            {/* Emergency Stop Button for Development */}
            {process.env.NODE_ENV === 'development' && (
              <button
                onClick={async () => {
                  if (confirm('Emergency stop all generations? This will cancel everything.')) {
                    await GenerationManager.emergencyStopAll();
                    setIsGenerating(false);
                    setCurrentGenerationId(null);
                    setError('Emergency stop executed');
                  }
                }}
                className="bg-red-600 text-white px-3 py-1 rounded text-sm hover:bg-red-700 transition-colors"
              >
                Emergency Stop
              </button>
            )}
            
            <button
              onClick={async () => {
                try {
                  const response = await fetch('/api/sync-images', { method: 'POST' });
                  if (response.ok) {
                    alert('Images synced successfully! Refresh the page to see them.');
                    window.location.reload();
                  } else {
                    alert('Failed to sync images');
                  }
                } catch (error) {
                  console.error('Sync error:', error);
                  alert('Failed to sync images');
                }
              }}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors mr-2"
            >
              Sync Images
            </button>
            <Link 
              href="/" 
              className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Back to Gallery
            </Link>
          </div>
        </div>

        {/* 3-Pane Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Gallery */}
          <div className="lg:col-span-1">
            <LabGallery
              images={images}
              selectedId={selectedImage?.id || null}
              onSelect={handleImageSelect}
            />
          </div>

          {/* Center: Preview + Variations */}
          <div className="lg:col-span-1">
            <LabPreview
              selectedImage={selectedImage}
              variations={variations}
              onVariationAction={handleVariationAction}
            />
          </div>

          {/* Right: Generate Panel */}
          <div className="lg:col-span-1">
            <LabGenerate
              selectedImage={selectedImage}
              onGenerate={handleGenerate}
              onExperiment={handleExperiment}
              onStop={handleStopGeneration}
              isGenerating={isGenerating}
              progress={generationProgress.total > 0 ? {
                current: generationProgress.current,
                total: generationProgress.total,
                message: generationProgress.message
              } : undefined}
              onGenerationComplete={() => {
                // Reload variations when bulk generation completes
                const loadVariations = async () => {
                  try {
                    const response = await fetch(`/api/variations?parentId=${selectedImage?.id}`);
                    if (response.ok) {
                      const data = await response.json();
                      setVariations(data.variations || []);
                    }
                  } catch (error) {
                    console.error('Failed to reload variations:', error);
                  }
                };
                loadVariations();
              }}
            />
          </div>
        </div>

        {/* Enhanced Error Display */}
        {error && (
          <div className="mt-8 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-600">
              <strong>Error:</strong> {error}
            </p>
            {error.includes("fetch failed") && (
              <p className="text-xs text-red-500 mt-1">
                Make sure ComfyUI is running on port 8188
              </p>
            )}
            {currentGenerationId && (
              <div className="mt-2">
                <button
                  onClick={() => handleStopGeneration()}
                  className="text-xs bg-red-600 text-white px-2 py-1 rounded hover:bg-red-700"
                >
                  Force Cancel Generation
                </button>
              </div>
            )}
          </div>
        )}

        {/* Enhanced Progress Display */}
        {isGenerating && generationProgress.started && (
          <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <div className="text-sm text-blue-700 mb-1">{generationProgress.message}</div>
                <div className="w-full bg-blue-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${generationProgress.total > 0 ? (generationProgress.current / generationProgress.total) * 100 : 0}%` }}
                  ></div>
                </div>
              </div>
              <div className="text-xs text-blue-600">
                {generationProgress.current}/{generationProgress.total}
              </div>
              <button
                onClick={() => handleStopGeneration()}
                className="text-xs bg-red-600 text-white px-3 py-1 rounded hover:bg-red-700"
              >
                Stop
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function LabClient({ images }: LabClientProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-gray-50 flex items-center justify-center">Loading...</div>}>
      <LabContent images={images} />
    </Suspense>
  );
}
