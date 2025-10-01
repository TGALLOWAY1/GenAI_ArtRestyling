"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import PhotoSwipe from "photoswipe";
import "photoswipe/style.css";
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

interface GalleryPageProps {
  images: ImageRec[];
}

export default function GalleryPage({ images }: GalleryPageProps) {
  const [selectedHero, setSelectedHero] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{id: string, name: string} | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [generatedImages, setGeneratedImages] = useState<{id: string, data: string}[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [selectedToSave, setSelectedToSave] = useState<Set<string>>(new Set());
  const galleryRef = useRef<HTMLDivElement>(null);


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
    prompt: PRESETS["villain-spiky"].prompt,
    negative_prompt: PRESETS["villain-spiky"].negative_prompt,
    denoise_strength: PRESETS["villain-spiky"].denoise_strength,
    guidance_scale: PRESETS["villain-spiky"].guidance_scale,
    steps: PRESETS["villain-spiky"].stepsDraft,
    ip_weight: PRESETS["villain-spiky"].ip_weight,
    use_controlnet: PRESETS["villain-spiky"].controlnet.enabled,
    controlnet_type: PRESETS["villain-spiky"].controlnet.type as "lineart" | "none",
    controlnet_weight: PRESETS["villain-spiky"].controlnet.weight,
    speed_mode: "draft" as "draft" | "refine",
    seed: Math.floor(Math.random() * 1000000),
    batch_size: 4,
    width: 1024,
    height: 1024
  });

  const heroes = images.filter(img => img.type === "hero");
  const variants = images.filter(img => img.type === "variant");

  const getVariantsForHero = (heroId: string) => {
    return variants.filter(v => v.parentId === heroId);
  };

  // Prepare PhotoSwipe gallery data
  const prepareGalleryData = () => {
    const galleryItems: any[] = [];
    
    heroes.forEach((hero) => {
      const heroVariants = getVariantsForHero(hero.id);
      
      // Add hero image
      galleryItems.push({
        src: hero.path,
        width: 1024,
        height: 1024,
        alt: `Hero ${hero.id}`,
        data: { type: 'hero', id: hero.id }
      });
      
      // Add variant images
      heroVariants.forEach((variant) => {
        galleryItems.push({
          src: variant.path,
          width: 1024,
          height: 1024,
          alt: `Variant ${variant.id}`,
          data: { type: 'variant', id: variant.id, parentId: variant.parentId }
        });
      });
    });
    
    return galleryItems;
  };

  const openPhotoSwipe = (index: number) => {
    const galleryData = prepareGalleryData();
    
    const pswp = new PhotoSwipe({
      dataSource: galleryData,
      index: index,
      bgOpacity: 0.8,
      showHideOpacity: true,
      zoom: true,
      closeOnVerticalDrag: true,
      imageClickAction: 'next',
      tapAction: 'toggle-controls',
      doubleTapAction: 'zoom',
      preloadFirstSlide: true,
      spacing: 0.1,
      loop: true,
      returnFocus: true,
      trapFocus: true,
      escKey: true,
      arrowKeys: true,
      bgClickAction: 'close',
      clickToCloseNonZoomable: true,
      closeTitle: 'Close (Esc)',
      zoomTitle: 'Zoom in/out',
      arrowPrevTitle: 'Previous (arrow left)',
      arrowNextTitle: 'Next (arrow right)',
      counterTitle: '{{index}} / {{total}}',
      indexIndicatorSep: ' / ',
      errorMsg: 'The image could not be loaded.',
      maxWidthToAnimate: 400,
      showAnimationDuration: 333,
      hideAnimationDuration: 333,
      allowPanToNext: true
    });

    pswp.init();
  };

  const handleGenerate = async (count: number) => {
    if (!selectedHero) return;
    
    setIsGenerating(true);
    try {
      const response = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceId: selectedHero,
          params: { ...params, batch_size: count }
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        setGeneratedImages(result.images);
        setSelectedToSave(new Set(result.images.map((img: any) => img.id)));
        setShowSaveModal(true);
        setIsDrawerOpen(false);
      }
    } catch (error) {
      console.error("Generation failed:", error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveSelected = async () => {
    try {
      const response = await fetch("/api/save-images", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: generatedImages.filter(img => selectedToSave.has(img.id)),
          parentId: selectedHero
        })
      });
      
      if (response.ok) {
        setShowSaveModal(false);
        setGeneratedImages([]);
        setSelectedToSave(new Set());
        // Refresh the page to show new variants
        window.location.reload();
      }
    } catch (error) {
      console.error("Save failed:", error);
    }
  };

  const handleDelete = async (imageId: string) => {
    if (!deleteConfirm) return;
    
    setIsDeleting(true);
    try {
      const response = await fetch("/api/delete-image", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: imageId })
      });
      
      if (response.ok) {
        // Refresh the page to show updated gallery
        window.location.reload();
      } else {
        console.error("Delete failed");
        alert("Failed to delete image. Please try again.");
      }
    } catch (error) {
      console.error("Delete failed:", error);
      alert("Failed to delete image. Please try again.");
    } finally {
      setIsDeleting(false);
      setDeleteConfirm(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Art Gallery</h1>
          <Link 
            href="/lab" 
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Open Lab
          </Link>
        </div>


        {heroes.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-gray-500 text-lg mb-4">No artwork uploaded yet</div>
            <Link 
              href="/lab" 
              className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Upload Your First Hero
            </Link>
          </div>
        ) : (
          <div className="space-y-12">
            {heroes.map((hero) => {
              const heroVariants = getVariantsForHero(hero.id);
              return (
                <div key={hero.id} className="bg-white rounded-lg shadow-sm p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold text-gray-900">
                      Hero: {hero.id}
                    </h2>
                    <button
                      onClick={() => {
                        setSelectedHero(hero.id);
                        setIsDrawerOpen(true);
                      }}
                      className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Generate
                    </button>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" ref={galleryRef}>
                    {/* Hero Image */}
                    <div 
                      className="relative group cursor-pointer bg-white rounded-lg shadow-sm"
                      onClick={() => {
                        const galleryData = prepareGalleryData();
                        const heroIndex = galleryData.findIndex(item => item.data.id === hero.id);
                        openPhotoSwipe(heroIndex);
                      }}
                    >
                      {hero.path ? (
                        <img
                          src={hero.path}
                          alt={`Hero ${hero.id}`}
                          className="w-full h-64 object-cover rounded-lg hover:opacity-90 transition-opacity"
                          onError={(e) => {
                            console.error('❌ IMAGE FAILED TO LOAD:', hero.path);
                            e.currentTarget.style.display = 'none';
                          }}
                          onLoad={(e) => {
                            console.log('✅ IMAGE LOADED SUCCESSFULLY:', hero.path);
                          }}
                        />
                      ) : (
                        <div className="w-full h-64 flex items-center justify-center text-gray-500 bg-gray-100 rounded-lg border-2 border-dashed border-gray-400">
                          No image path provided
                        </div>
                      )}
                      
                      {/* Delete Button */}
                      <button
                        className="absolute top-2 right-2 bg-red-600 text-white text-xs px-2 py-1 rounded hover:bg-red-700 transition-colors opacity-0 group-hover:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteConfirm({ id: hero.id, name: `Hero: ${hero.id}` });
                        }}
                        title="Delete image"
                      >
                        🗑️
                      </button>
                    </div>

                    {/* Variant Images */}
                    {heroVariants.map((variant) => (
                      <div 
                        key={variant.id} 
                        className="relative group cursor-pointer bg-white rounded-lg shadow-sm overflow-hidden"
                        onClick={() => {
                          const galleryData = prepareGalleryData();
                          const variantIndex = galleryData.findIndex(item => item.data.id === variant.id);
                          openPhotoSwipe(variantIndex);
                        }}
                      >
                        <img
                          src={variant.path}
                          alt={`Variant ${variant.id}`}
                          className="w-full h-64 object-cover"
                          onError={(e) => {
                            console.error('Variant image failed to load:', variant.path, e);
                            e.currentTarget.style.display = 'none';
                          }}
                          onLoad={() => {
                            console.log('Variant image loaded successfully:', variant.path);
                          }}
                        />
                        <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-20 transition-all duration-200 flex items-center justify-center">
                          <span className="text-white opacity-0 group-hover:opacity-100 text-sm font-medium bg-black bg-opacity-50 px-2 py-1 rounded">
                            Click to view
                          </span>
                        </div>
                        <div className="absolute top-2 right-2 flex gap-1">
                          <Link 
                            href={`/image/${variant.id}`}
                            className="bg-blue-600 text-white text-xs px-2 py-1 rounded hover:bg-blue-700 transition-colors"
                            onClick={(e) => e.stopPropagation()}
                          >
                            Compare
                          </Link>
                          <button
                            className="bg-red-600 text-white text-xs px-2 py-1 rounded hover:bg-red-700 transition-colors"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteConfirm({ id: variant.id, name: `Variant: ${variant.id}` });
                            }}
                            title="Delete variant"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {heroVariants.length === 0 && (
                    <div className="text-center py-8 text-gray-500">
                      No variants generated yet. Use the Generate button to create variations.
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Right Drawer */}
        {isDrawerOpen && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-end">
            <div className="bg-white w-96 h-full overflow-y-auto p-6">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-semibold">Generate Variants</h2>
                <button
                  onClick={() => setIsDrawerOpen(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-4">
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

                {/* Denoise */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Denoise: {params.denoise_strength}
                    <span className="text-xs text-gray-500 ml-2">(Higher = more different)</span>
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
                </div>

                {/* IP Weight */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    IP Weight: {params.ip_weight}
                    <span className="text-xs text-gray-500 ml-2">(Higher = stronger style lock)</span>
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
                    <span className="text-sm font-medium text-gray-700">ControlNet</span>
                  </label>
                  {params.use_controlnet && (
                    <div className="mt-2">
                      <label className="block text-sm text-gray-600 mb-1">
                        Weight: {params.controlnet_weight}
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
                    </div>
                  )}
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
                        onChange={(e) => setParams(prev => ({ ...prev, speed_mode: e.target.value as "draft" | "refine" }))}
                      />
                      <span className="text-sm">Draft</span>
                    </label>
                    <label className="flex items-center space-x-2">
                      <input
                        type="radio"
                        value="refine"
                        checked={params.speed_mode === "refine"}
                        onChange={(e) => setParams(prev => ({ ...prev, speed_mode: e.target.value as "draft" | "refine" }))}
                      />
                      <span className="text-sm">Refine</span>
                    </label>
                  </div>
                </div>

                {/* Generate Buttons */}
                <div className="space-y-2">
                  <button
                    onClick={() => handleGenerate(4)}
                    disabled={isGenerating}
                    className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    {isGenerating ? "Generating..." : "Generate 4"}
                  </button>
                  <button
                    onClick={() => handleGenerate(8)}
                    disabled={isGenerating}
                    className="w-full bg-green-600 text-white py-2 px-4 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                  >
                    {isGenerating ? "Generating..." : "Generate 8"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Dialog */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center">
            <div className="bg-white rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">
                Delete Image
              </h3>
              <p className="text-gray-600 mb-6">
                Are you sure you want to delete <strong>{deleteConfirm.name}</strong>? 
                This action cannot be undone.
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                  disabled={isDeleting}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDelete(deleteConfirm.id)}
                  className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors disabled:opacity-50"
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting..." : "Delete"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Save Generated Images Modal */}
        {showSaveModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-hidden">
              <div className="p-6 border-b">
                <h3 className="text-xl font-semibold text-gray-900">
                  Save Generated Images
                </h3>
                <p className="text-gray-600 mt-2">
                  Select which images you'd like to save to your gallery.
                </p>
              </div>
              
              <div className="p-6 overflow-y-auto max-h-[60vh]">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {generatedImages.map((img) => (
                    <div key={img.id} className="relative">
                      <div className="aspect-square bg-gray-100 rounded-lg overflow-hidden">
                        <img
                          src={`data:image/png;base64,${img.data}`}
                          alt="Generated image"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="absolute top-2 left-2">
                        <input
                          type="checkbox"
                          checked={selectedToSave.has(img.id)}
                          onChange={(e) => {
                            const newSelected = new Set(selectedToSave);
                            if (e.target.checked) {
                              newSelected.add(img.id);
                            } else {
                              newSelected.delete(img.id);
                            }
                            setSelectedToSave(newSelected);
                          }}
                          className="w-4 h-4 text-blue-600 bg-white border-gray-300 rounded focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="p-6 border-t bg-gray-50 flex justify-between items-center">
                <div className="text-sm text-gray-600">
                  {selectedToSave.size} of {generatedImages.length} images selected
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowSaveModal(false);
                      setGeneratedImages([]);
                      setSelectedToSave(new Set());
                    }}
                    className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleSaveSelected}
                    disabled={selectedToSave.size === 0}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    Save Selected ({selectedToSave.size})
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
