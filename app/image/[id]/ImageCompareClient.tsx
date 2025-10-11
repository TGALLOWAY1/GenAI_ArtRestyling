"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { VariationRec, ImageRec, BlendRec } from '@/lib/types';
import BlendLaunchButton from '@/components/blend/BlendLaunchButton';
import { mediaUrl } from '@/lib/media';

interface ImageCompareClientProps {
  variation: VariationRec;
  original: ImageRec;
}

export default function ImageCompareClient({ variation, original }: ImageCompareClientProps) {
  const router = useRouter();
  const [sliderPosition, setSliderPosition] = useState(50);
  const [blends, setBlends] = useState<BlendRec[]>([]);
  const [blendsLoading, setBlendsLoading] = useState(false);

  // Load blends for this image
  const loadBlends = useCallback(async () => {
    try {
      setBlendsLoading(true);
      const response = await fetch(`/api/blends?imageId=${variation.id}`);
      if (response.ok) {
        const data = await response.json();
        setBlends(data.blends || []);
      }
    } catch (error) {
      console.error('Error loading blends:', error);
    } finally {
      setBlendsLoading(false);
    }
  }, [variation.id]);

  // Load blends on mount
  useEffect(() => {
    loadBlends();
  }, [loadBlends]);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSliderPosition(parseInt(e.target.value));
  };

  const handleRefine = () => {
    // Navigate to lab with refinement parameters
    const params = new URLSearchParams({
      mode: 'refine',
      variationId: variation.id,
      seed: variation.seed?.toString() || '',
      steps: (variation.steps || 20).toString(),
      guidance_scale: (variation.guidance_scale || 7).toString(),
      denoise_strength: (variation.denoise_strength || 0.75).toString(),
      prompt: variation.prompt || '',
    });
    
    router.push(`/lab?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="container mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold text-gray-900">Image Comparison</h1>
              <p className="text-gray-600 text-sm">
                Original vs Variation • {variation.width}×{variation.height}
              </p>
            </div>
            <div className="text-sm text-gray-500">
              Seed: {variation.seed || 'N/A'} • Steps: {variation.steps || 'N/A'}
            </div>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[70vh]">
          {/* Original Image */}
          <div className="bg-white rounded-lg shadow-sm p-3">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Original</h2>
            <div className="bg-gray-100 rounded-lg overflow-hidden max-h-[50vh] flex items-center justify-center">
              <Image
                src={mediaUrl(original.path)}
                alt="Original"
                width={800}
                height={600}
                className="max-w-full max-h-full object-contain"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = '/placeholder.svg';
                }}
              />
            </div>
            <div className="mt-2 text-xs text-gray-600">
              <p><strong>Dimensions:</strong> {original.width}×{original.height}</p>
              <p><strong>Created:</strong> {new Date(original.createdAt).toLocaleDateString()}</p>
            </div>
          </div>

          {/* Variation Image */}
          <div className="bg-white rounded-lg shadow-sm p-3">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">Variation</h2>
            <div className="bg-gray-100 rounded-lg overflow-hidden max-h-[50vh] flex items-center justify-center">
              <Image
                src={mediaUrl(variation.path)}
                alt="Variation"
                width={800}
                height={600}
                className="max-w-full max-h-full object-contain"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.src = '/placeholder.svg';
                }}
              />
            </div>
            <div className="mt-2 text-xs text-gray-600">
              <p><strong>Dimensions:</strong> {variation.width}×{variation.height}</p>
              <p><strong>Created:</strong> {new Date(variation.createdAt).toLocaleDateString()}</p>
              {variation.prompt && (
                <p><strong>Prompt:</strong> {variation.prompt}</p>
              )}
            </div>
          </div>
        </div>

        {/* Comparison Slider */}
        <div className="mt-8 bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Interactive Comparison</h2>
          <div className="space-y-4">
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">Original</span>
              <input
                type="range"
                min="0"
                max="100"
                value={sliderPosition}
                onChange={handleSliderChange}
                className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
              />
              <span className="text-sm text-gray-600">Variation</span>
            </div>
            <div className="text-center text-sm text-gray-500">
              Position: {sliderPosition}% • Use slider to compare images
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-8 bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="text-center">
              <button
                onClick={handleRefine}
                className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors"
              >
                Refine This Variation
              </button>
              <p className="text-xs text-gray-500 text-center">
                Same seed, higher steps for better quality
              </p>
            </div>
            
            <div className="text-center">
              <BlendLaunchButton 
                sourceId={variation.id}
                className="w-full bg-purple-600 text-white py-2 px-4 rounded-lg hover:bg-purple-700 transition-colors"
              >
                🔀 Blend with Another Image
              </BlendLaunchButton>
              <p className="text-xs text-gray-500 text-center">
                Create crossfade blends between images
              </p>
            </div>
            
            <div className="text-center">
              <Link
                href={`/gallery`}
                className="block w-full bg-gray-600 text-white py-2 px-4 rounded-lg hover:bg-gray-700 transition-colors text-center"
              >
                Back to Gallery
              </Link>
            </div>
          </div>
        </div>

        {/* Blends Section */}
        <div className="mt-8 bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Blends ({blends.length})
          </h2>
          
          <div className="min-h-[200px]">
            {blendsLoading ? (
              <div className="text-center py-8 text-gray-500">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto mb-4"></div>
                <p>Loading blends...</p>
              </div>
            ) : blends.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <div className="text-2xl mb-2">🔀</div>
                <p>No blends found for this image.</p>
                <p className="text-sm">Create blends using the &quot;Blend with Another Image&quot; button above.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {blends.map((blend) => (
                  <div
                    key={blend.id}
                    className="aspect-square bg-gray-200 rounded-lg overflow-hidden cursor-pointer hover:ring-2 hover:ring-blue-500 transition-all group"
                    onClick={() => {
                      // Open blend in compare view or lightbox
                      window.open(mediaUrl(blend.path), '_blank');
                    }}
                  >
                    <img
                      src={mediaUrl(blend.thumbPath || blend.path)}
                      alt={`Blend ${blend.id}`}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      onError={(e) => {
                        const target = e.target as HTMLImageElement;
                        target.src = '/placeholder.svg';
                      }}
                    />
                    
                    {/* Overlay with info */}
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-end">
                      <div className="p-2 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                        <div className="text-xs font-medium">
                          t={blend.t?.toFixed(2)}
                        </div>
                        <div className="text-xs text-gray-300">
                          {blend.saved ? 'Saved' : 'Temporary'}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}