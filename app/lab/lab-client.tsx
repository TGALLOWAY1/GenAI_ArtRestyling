"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { PRESETS } from "@/lib/presets";

type ImageRec = {
  id: string;
  type: "hero" | "variant";
  parentId?: string;
  path: string;
  params?: Record<string, unknown>;
  createdAt: number;
  tags?: string[];
};

interface LabClientProps {
  images: ImageRec[];
}

function LabContent({ images }: LabClientProps) {
  const searchParams = useSearchParams();
  const heroId = searchParams.get("heroId");
  
  // Filter images for gallery display
  const heroes = images.filter(img => img.type === "hero");
  
  // Auto-select first hero if no heroId in URL and heroes exist
  const initialHeroId = heroId || (heroes.length > 0 ? heroes[0].id : null);
  const initialHeroImage = initialHeroId ? heroes.find(h => h.id === initialHeroId)?.path || null : null;
  
  const [selectedHero, setSelectedHero] = useState<string | null>(initialHeroId);
  const [heroImage, setHeroImage] = useState<string | null>(initialHeroImage);
  const [isUploading, setIsUploading] = useState(false);
  const [params, setParams] = useState<{
    prompt: string;
    negative_prompt: string;
    denoise_strength: number;
    guidance_scale: number;
    steps: number;
    ip_weight: number;
    use_controlnet: boolean;
    controlnet_type: "lineart" | "none";
    controlnet_weight: number;
    speed_mode: "draft" | "refine";
    seed: number;
    batch_size: number;
    width: number;
    height: number;
  }>({
    prompt: PRESETS["style-preserve"].prompt,
    negative_prompt: PRESETS["style-preserve"].negative_prompt,
    denoise_strength: PRESETS["style-preserve"].denoise_strength,
    guidance_scale: PRESETS["style-preserve"].guidance_scale,
    steps: PRESETS["style-preserve"].stepsDraft,
    ip_weight: PRESETS["style-preserve"].ip_weight,
    use_controlnet: PRESETS["style-preserve"].controlnet.enabled,
    controlnet_type: PRESETS["style-preserve"].controlnet.type as "lineart" | "none",
    controlnet_weight: PRESETS["style-preserve"].controlnet.weight,
    speed_mode: "draft" as "draft" | "refine",
    seed: 123456,
    batch_size: 4,
    width: 1024,
    height: 1024
  });
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<Array<{ id: string; path: string; parentId: string; seed: number; timing: number; data?: string }>>([]);
  const [comfyPayload, setComfyPayload] = useState<Record<string, unknown> | null>(null);
  const [showPayload, setShowPayload] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [comfyStatus, setComfyStatus] = useState<{ ok: boolean; url: string } | null>(null);
  const [isSmokeTesting, setIsSmokeTesting] = useState(false);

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

  // Filter images for gallery display
  const variants = images.filter(img => img.type === "variant");
  
  const getVariantsForHero = (heroId: string) => {
    return variants.filter(v => v.parentId === heroId);
  };

  const handleImageSelect = (image: ImageRec) => {
    setSelectedHero(image.id);
    setHeroImage(image.path);
  };

  const handleFileUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    setIsUploading(true);
    try {
      // Step 1: Get upload URL
      const uploadResponse = await fetch('/api/upload-url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mime: file.type })
      });
      
      const { url, key } = await uploadResponse.json();
      
      // Step 2: Upload file
      console.log('Uploading to URL:', url);
      const uploadResult = await fetch(url, {
        method: 'PUT',
        body: file
      });
      
      console.log('Upload result status:', uploadResult.status);
      console.log('Upload result ok:', uploadResult.ok);
      
      if (!uploadResult.ok) {
        const errorText = await uploadResult.text();
        console.error('Upload error response:', errorText);
        throw new Error(`Upload failed: ${uploadResult.status} - ${errorText}`);
      }
      
      // Step 3: Complete upload
      const completeResponse = await fetch('/api/upload-complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key })
      });
      
      const { image } = await completeResponse.json();
      
      // Update state
      setSelectedHero(image.id);
      setHeroImage(image.path);
      
      // Don't redirect - stay on lab page to test the uploaded image
      console.log('Upload successful, staying on lab page');
      
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Upload failed. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handlePresetChange = (presetKey: keyof typeof PRESETS) => {
    const preset = PRESETS[presetKey];
    setParams(prev => ({
      ...prev,
      prompt: preset.prompt,
      negative_prompt: preset.negative_prompt,
      denoise_strength: preset.denoise_strength,
      guidance_scale: preset.guidance_scale,
      steps: preset.stepsDraft,
      ip_weight: preset.ip_weight,
      use_controlnet: preset.controlnet.enabled,
      controlnet_type: preset.controlnet.type as "lineart" | "none",
      controlnet_weight: preset.controlnet.weight,
      speed_mode: "draft" // Reset to draft when changing presets
    }));
  };

  const handleGenerate = async () => {
    if (!selectedHero) return;
    
    setIsGenerating(true);
    setError(null);
    const startTime = Date.now();
    
    try {
      const payload = {
        sourceId: selectedHero,
        params: { ...params }
      };
      
      setComfyPayload(payload);
      
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }
      
      const data = await response.json();
      const endTime = Date.now();
      const timing = endTime - startTime;
      
      if (!data.images || !Array.isArray(data.images)) {
        throw new Error('Invalid response format from server');
      }
      
      // Convert generated images to results format
      const resultsWithTiming = data.images.map((img: { id: string; data: string }) => ({
        id: img.id,
        path: `data:image/png;base64,${img.data}`, // Use base64 data URL
        parentId: selectedHero!,
        seed: payload.params.seed,
        timing,
        data: img.data
      }));
      
      setResults(prev => [...prev, ...resultsWithTiming]);
    } catch (error) {
      console.error("Generation failed:", error);
      setError(error instanceof Error ? error.message : "Generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRefineSeed = async (seed: number) => {
    if (!selectedHero) return;
    
    setIsGenerating(true);
    setError(null);
    const startTime = Date.now();
    
    try {
      const payload = {
        sourceId: selectedHero,
        params: { 
          ...params, 
          seed,
          speed_mode: "refine",
          steps: 24
        }
      };
      
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }
      
      const data = await response.json();
      const endTime = Date.now();
      const timing = endTime - startTime;
      
      if (!data.images || !Array.isArray(data.images)) {
        throw new Error('Invalid response format from server');
      }
      
      const resultsWithTiming = data.images.map((img: { id: string; data: string }) => ({
        id: img.id,
        path: `data:image/png;base64,${img.data}`,
        parentId: selectedHero!,
        seed,
        timing,
        data: img.data
      }));
      
      setResults(prev => [...prev, ...resultsWithTiming]);
    } catch (error) {
      console.error("Refinement failed:", error);
      setError(error instanceof Error ? error.message : "Refinement failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSmokeTest = async () => {
    if (!selectedHero) {
      alert('Please select a hero image first');
      return;
    }
    
    setIsSmokeTesting(true);
    setError(null);
    
    try {
      const payload = {
        sourceId: selectedHero,
        params: {
          prompt: "alien creature",
          negative_prompt: "text, watermark",
          denoise_strength: 0.45,
          steps: 4,
          guidance_scale: 2.0,
          seed: 12345,
          batch_size: 1,
          width: 1024,
          height: 1024,
          ip_weight: 0.8,
          use_controlnet: false,
          controlnet_type: "none" as const,
          controlnet_weight: 0.0,
          speed_mode: "draft" as const
        }
      };
      
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }
      
      const data = await response.json();
      if (data.images && data.images.length > 0) {
        alert('Smoke test passed! ComfyUI is working correctly.');
      } else {
        throw new Error('No images generated');
      }
    } catch (error) {
      console.error("Smoke test failed:", error);
      setError(error instanceof Error ? error.message : "Smoke test failed");
    } finally {
      setIsSmokeTesting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Lab - Parameter Testbed</h1>
          <div className="flex items-center gap-4">
            {/* ComfyUI Status */}
            <div className="flex items-center gap-2">
              <div className={`w-3 h-3 rounded-full ${comfyStatus?.ok ? 'bg-green-500' : 'bg-red-500'}`}></div>
              <span className="text-sm text-gray-600">
                ComfyUI: {comfyStatus?.ok ? 'Connected' : 'Disconnected'}
              </span>
              {comfyStatus && (
                <span className="text-xs text-gray-500">({comfyStatus.url})</span>
              )}
            </div>
            <Link 
              href="/" 
              className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
            >
              Back to Gallery
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Hero Selection & Gallery */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Hero Image</h2>
              
              {/* Selected Hero Display */}
              <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center mb-6">
                {heroImage ? (
                  <div className="relative w-full h-32">
                    <Image
                      src={heroImage}
                      alt="Selected hero"
                      fill
                      className="object-cover rounded"
                    />
                    <div className="absolute top-2 left-2 bg-green-500 text-white text-xs px-2 py-1 rounded">
                      Ready to Generate
                    </div>
                  </div>
                ) : (
                  <div className="text-gray-500">
                    <p>No hero selected</p>
                    <p className="text-sm mb-4">Select an image from the gallery below</p>
                  </div>
                )}
              </div>

              {/* Upload Section - Only show if no images exist */}
              {heroes.length === 0 && (
                <div className="mb-6">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    disabled={isUploading}
                    className="hidden"
                    id="hero-upload"
                  />
                  <label
                    htmlFor="hero-upload"
                    className={`inline-block w-full px-4 py-2 rounded-lg cursor-pointer transition-colors text-center ${
                      isUploading
                        ? 'bg-gray-400 text-gray-600 cursor-not-allowed'
                        : 'bg-blue-600 text-white hover:bg-blue-700'
                    }`}
                  >
                    {isUploading ? 'Uploading...' : 'Upload Hero Image'}
                  </label>
                </div>
              )}

              {/* Vertical Gallery */}
              {heroes.length > 0 && (
                <div>
                  <h3 className="text-lg font-medium text-gray-900 mb-3">Gallery Images</h3>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {heroes.map((hero) => {
                      const heroVariants = getVariantsForHero(hero.id);
                      return (
                        <div key={hero.id} className="border rounded-lg p-3">
                          {/* Hero Image */}
                          <div 
                            className={`relative cursor-pointer rounded-lg overflow-hidden mb-2 ${
                              selectedHero === hero.id ? 'ring-2 ring-blue-500' : ''
                            }`}
                            onClick={() => handleImageSelect(hero)}
                          >
                            <div className="aspect-square bg-gray-200">
                              <Image
                                src={hero.path}
                                alt={`Hero ${hero.id}`}
                                width={200}
                                height={200}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="absolute top-2 left-2 bg-black bg-opacity-50 text-white text-xs px-2 py-1 rounded">
                              Hero
                            </div>
                            {selectedHero === hero.id && (
                              <div className="absolute inset-0 bg-blue-500 bg-opacity-20 flex items-center justify-center">
                                <div className="bg-blue-500 text-white text-xs px-2 py-1 rounded">
                                  Selected
                                </div>
                              </div>
                            )}
                          </div>
                          
                          {/* Variants */}
                          {heroVariants.length > 0 && (
                            <div className="space-y-1">
                              <div className="text-xs text-gray-600">Variants ({heroVariants.length}):</div>
                              <div className="grid grid-cols-2 gap-1">
                                {heroVariants.slice(0, 4).map((variant) => (
                                  <div 
                                    key={variant.id}
                                    className="relative cursor-pointer rounded overflow-hidden"
                                    onClick={() => handleImageSelect(variant)}
                                  >
                                    <div className="aspect-square bg-gray-200">
                                      <Image
                                        src={variant.path}
                                        alt={`Variant ${variant.id}`}
                                        width={100}
                                        height={100}
                                        className="w-full h-full object-cover"
                                      />
                                    </div>
                                    {selectedHero === variant.id && (
                                      <div className="absolute inset-0 bg-blue-500 bg-opacity-20 flex items-center justify-center">
                                        <div className="bg-blue-500 text-white text-xs px-1 py-0.5 rounded">
                                          ✓
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                ))}
                                {heroVariants.length > 4 && (
                                  <div className="aspect-square bg-gray-100 flex items-center justify-center text-xs text-gray-500">
                                    +{heroVariants.length - 4}
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Middle: Controls */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6 space-y-6">
              <h2 className="text-xl font-semibold text-gray-900">Parameters</h2>
              
              {/* Presets */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Presets
                </label>
                <div className="space-y-2">
                  {Object.keys(PRESETS).map((key) => (
                    <button
                      key={key}
                      onClick={() => handlePresetChange(key as keyof typeof PRESETS)}
                      className="w-full text-left px-3 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded transition-colors"
                    >
                      {key.replace("-", " ").replace(/\b\w/g, l => l.toUpperCase())}
                    </button>
                  ))}
                </div>
              </div>

              {/* Prompt */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Prompt
                </label>
                <textarea
                  value={params.prompt}
                  onChange={(e) => setParams(prev => ({ ...prev, prompt: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={3}
                />
              </div>

              {/* Negative Prompt */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Negative Prompt
                </label>
                <textarea
                  value={params.negative_prompt}
                  onChange={(e) => setParams(prev => ({ ...prev, negative_prompt: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={2}
                />
              </div>

              {/* Denoise */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Denoise: {params.denoise_strength}
                  <span className="text-xs text-gray-500 ml-2">
                    {params.denoise_strength < 0.5 ? "More similar" : params.denoise_strength > 0.6 ? "More different" : "Balanced"}
                  </span>
                </label>
                <input
                  type="range"
                  min="0.35"
                  max="0.70"
                  step="0.01"
                  value={params.denoise_strength}
                  onChange={(e) => setParams(prev => ({ ...prev, denoise_strength: parseFloat(e.target.value) }))}
                  className="w-full"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Lower = more similar to original, Higher = more creative variation
                </div>
              </div>

              {/* IP Weight */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  IP Weight: {params.ip_weight}
                  <span className="text-xs text-gray-500 ml-2">
                    {params.ip_weight < 0.7 ? "Weak style" : params.ip_weight > 0.9 ? "Strong style" : "Good style"}
                  </span>
                </label>
                <input
                  type="range"
                  min="0.4"
                  max="1.0"
                  step="0.05"
                  value={params.ip_weight}
                  onChange={(e) => setParams(prev => ({ ...prev, ip_weight: parseFloat(e.target.value) }))}
                  className="w-full"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Higher = stronger style lock, keeps original art style better
                </div>
              </div>

              {/* ControlNet */}
              <div>
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={params.use_controlnet}
                    onChange={(e) => setParams(prev => ({ ...prev, use_controlnet: e.target.checked }))}
                    className="rounded"
                  />
                  <span className="text-sm font-medium text-gray-700">ControlNet (Lineart)</span>
                </label>
                <div className="text-xs text-gray-500 mt-1">
                  Preserves composition structure from original image
                </div>
                {params.use_controlnet && (
                  <div className="mt-2">
                    <label className="block text-sm text-gray-600 mb-1">
                      Weight: {params.controlnet_weight}
                      <span className="text-xs text-gray-500 ml-2">
                        {params.controlnet_weight < 0.3 ? "Loose structure" : params.controlnet_weight > 0.7 ? "Rigid structure" : "Balanced"}
                      </span>
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={params.controlnet_weight}
                      onChange={(e) => setParams(prev => ({ ...prev, controlnet_weight: parseFloat(e.target.value) }))}
                      className="w-full"
                    />
                    <div className="text-xs text-gray-500 mt-1">
                      Lower = more creative freedom, Higher = more structure preservation
                    </div>
                  </div>
                )}
              </div>

              {/* Guidance Scale */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Guidance Scale: {params.guidance_scale}
                  <span className="text-xs text-gray-500 ml-2">
                    {params.guidance_scale < 2.0 ? "Creative" : params.guidance_scale > 3.0 ? "Strict" : "Balanced"}
                  </span>
                </label>
                <input
                  type="range"
                  min="1.0"
                  max="5.0"
                  step="0.1"
                  value={params.guidance_scale}
                  onChange={(e) => setParams(prev => ({ ...prev, guidance_scale: parseFloat(e.target.value) }))}
                  className="w-full"
                />
                <div className="text-xs text-gray-500 mt-1">
                  Lower = more creative interpretation, Higher = stricter prompt following
                </div>
              </div>

              {/* Steps */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Steps: {params.steps}
                </label>
                <input
                  type="range"
                  min="1"
                  max="50"
                  step="1"
                  value={params.steps}
                  onChange={(e) => setParams(prev => ({ ...prev, steps: parseInt(e.target.value) }))}
                  className="w-full"
                />
              </div>

              {/* Batch Size */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Batch Size: {params.batch_size}
                </label>
                <input
                  type="range"
                  min="1"
                  max="8"
                  step="1"
                  value={params.batch_size}
                  onChange={(e) => setParams(prev => ({ ...prev, batch_size: parseInt(e.target.value) }))}
                  className="w-full"
                />
              </div>

              {/* Dimensions */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Width: {params.width}
                  </label>
                  <select
                    value={params.width}
                    onChange={(e) => setParams(prev => ({ ...prev, width: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={512}>512</option>
                    <option value={768}>768</option>
                    <option value={1024}>1024</option>
                    <option value={1280}>1280</option>
                    <option value={1536}>1536</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Height: {params.height}
                  </label>
                  <select
                    value={params.height}
                    onChange={(e) => setParams(prev => ({ ...prev, height: parseInt(e.target.value) }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={512}>512</option>
                    <option value={768}>768</option>
                    <option value={1024}>1024</option>
                    <option value={1280}>1280</option>
                    <option value={1536}>1536</option>
                  </select>
                </div>
              </div>

              {/* Seed */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Seed: {params.seed}
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={params.seed}
                    onChange={(e) => setParams(prev => ({ ...prev, seed: parseInt(e.target.value) || 0 }))}
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    onClick={() => setParams(prev => ({ ...prev, seed: Math.floor(Math.random() * 1000000) }))}
                    className="px-3 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
                  >
                    Random
                  </button>
                </div>
              </div>

              {/* Speed Mode */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Speed Mode
                </label>
                <div className="space-y-2">
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      value="draft"
                      checked={params.speed_mode === "draft"}
                      onChange={(e) => setParams(prev => ({ 
                        ...prev, 
                        speed_mode: e.target.value as "draft" | "refine",
                        steps: e.target.value === "draft" ? 4 : 24
                      }))}
                    />
                    <span className="text-sm">Draft (Fast, 2-4 steps)</span>
                  </label>
                  <label className="flex items-center space-x-2">
                    <input
                      type="radio"
                      value="refine"
                      checked={params.speed_mode === "refine"}
                      onChange={(e) => setParams(prev => ({ 
                        ...prev, 
                        speed_mode: e.target.value as "draft" | "refine",
                        steps: e.target.value === "draft" ? 4 : 24
                      }))}
                    />
                    <span className="text-sm">Refine (Quality, 20+ steps)</span>
                  </label>
                </div>
              </div>

              {/* Generate Button */}
              <button
                onClick={handleGenerate}
                disabled={!selectedHero || isGenerating}
                className="w-full bg-blue-600 text-white py-3 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {isGenerating ? "Generating..." : "Generate"}
              </button>

              {/* Smoke Test Button */}
              <button
                onClick={handleSmokeTest}
                disabled={!selectedHero || isSmokeTesting}
                className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
              >
                {isSmokeTesting ? "Testing..." : "Quick Smoke Test"}
              </button>
              
              {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-600">
                    <strong>Error:</strong> {error}
                  </p>
                  {error.includes("fetch failed") && (
                    <p className="text-xs text-red-500 mt-1">
                      Make sure ComfyUI is running on port 8188
                    </p>
                  )}
                </div>
              )}

              {/* Comfy Payload */}
              {comfyPayload && (
                <div>
                  <button
                    onClick={() => setShowPayload(!showPayload)}
                    className="text-sm text-blue-600 hover:text-blue-700"
                  >
                    {showPayload ? "Hide" : "Show"} Comfy Payload
                  </button>
                  {showPayload && (
                    <pre className="mt-2 p-2 bg-gray-100 rounded text-xs overflow-auto max-h-40">
                      {JSON.stringify(comfyPayload, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Results */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Results</h2>
              
              {results.length === 0 ? (
                <div className="text-center py-12 text-gray-500">
                  No results yet. Generate some variants to see them here.
                </div>
              ) : (
                <div className="space-y-4">
                  {results.map((result, index) => (
                    <div key={`${result.id}-${index}`} className="border rounded-lg p-3">
                      <div className="relative group cursor-pointer mb-2">
                        <div className="aspect-square bg-gray-200 rounded-lg overflow-hidden">
                          <Image
                            src={result.path}
                            alt={`Variant ${result.id}`}
                            width={200}
                            height={200}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>
                      <div className="text-xs text-gray-600 space-y-1">
                        <div>Seed: {result.seed}</div>
                        <div>Timing: {result.timing}ms</div>
                        <button
                          onClick={() => handleRefineSeed(result.seed)}
                          className="text-blue-600 hover:text-blue-700 text-xs"
                        >
                          Refine this seed
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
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
