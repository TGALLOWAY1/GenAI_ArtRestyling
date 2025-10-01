// /app/image/[id]/page.tsx
"use client";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";

type ImageRow = {
  id: string;
  type: "hero" | "variant";
  parentId?: string;
  path: string;
  params?: Record<string, unknown>;
  createdAt: number;
  tags?: string[];
};

export default function ComparePage() {
  const params = useParams();
  const imageId = params.id as string;
  
  const [variant] = useState<ImageRow | null>(null);
  const [hero] = useState<ImageRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [sliderPosition, setSliderPosition] = useState(50);

  useEffect(() => {
    // In a real app, this would fetch from an API
    // For now, we'll simulate with empty state
    setLoading(false);
  }, [imageId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  if (!variant || !hero) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Image not found</h1>
          <Link 
            href="/gallery" 
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Gallery
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="container mx-auto px-4 py-8">
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900">Compare View</h1>
          <Link 
            href="/gallery" 
            className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 transition-colors"
          >
            Back to Gallery
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Compare View */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Hero vs Variant</h2>
              
              <div className="relative w-full aspect-square bg-gray-200 rounded-lg overflow-hidden">
                {/* Hero Image */}
                <div className="absolute inset-0">
                  <Image
                    src={hero.path}
                    alt={`Hero ${hero.id}`}
                    fill
                    className="object-cover"
                  />
                </div>
                
                {/* Variant Image with Slider */}
                <div 
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
                >
                  <Image
                    src={variant.path}
                    alt={`Variant ${variant.id}`}
                    fill
                    className="object-cover"
                  />
                </div>
                
                {/* Slider Handle */}
                <div 
                  className="absolute top-0 bottom-0 w-1 bg-white shadow-lg cursor-ew-resize z-10"
                  style={{ left: `${sliderPosition}%` }}
                >
                  <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-white rounded-full shadow-lg flex items-center justify-center">
                    <div className="w-2 h-2 bg-gray-400 rounded-full"></div>
                  </div>
                </div>
              </div>
              
              {/* Slider Control */}
              <div className="mt-4">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderPosition}
                  onChange={(e) => setSliderPosition(parseInt(e.target.value))}
                  className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                />
                <div className="flex justify-between text-sm text-gray-500 mt-2">
                  <span>Hero</span>
                  <span>Variant</span>
                </div>
              </div>
            </div>
          </div>

          {/* Parameters Panel */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm p-6 space-y-6">
              <h2 className="text-xl font-semibold text-gray-900">Parameters Used</h2>
              
              {variant.params && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Prompt</label>
                    <p className="text-sm text-gray-600 mt-1">{String(variant.params.prompt)}</p>
                  </div>
                  
                  {Boolean(variant.params.negative) && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Negative Prompt</label>
                      <p className="text-sm text-gray-600 mt-1">{String(variant.params.negative)}</p>
                    </div>
                  )}
                  
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Denoise</label>
                      <p className="text-sm text-gray-600">{String(variant.params.denoise)}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">IP Weight</label>
                      <p className="text-sm text-gray-600">{String(variant.params.ip_weight)}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Steps</label>
                      <p className="text-sm text-gray-600">{String(variant.params.steps)}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Guidance</label>
                      <p className="text-sm text-gray-600">{String(variant.params.guidance)}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">Speed Mode</label>
                      <p className="text-sm text-gray-600 capitalize">{String(variant.params.speed_mode)}</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700">ControlNet</label>
                      <p className="text-sm text-gray-600">
                        {(variant.params.controlnet as Record<string, unknown>)?.enabled ? "Enabled" : "Disabled"}
                      </p>
                    </div>
                  </div>
                  
                  {Boolean((variant.params.controlnet as Record<string, unknown>)?.enabled) && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700">ControlNet Weight</label>
                      <p className="text-sm text-gray-600">{String((variant.params.controlnet as Record<string, unknown>).weight)}</p>
                    </div>
                  )}
                </div>
              )}
              
              <div className="pt-4 border-t">
                <button className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 transition-colors">
                  Refine Selected
                </button>
                <p className="text-xs text-gray-500 mt-2 text-center">
                  Same seed, higher steps
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
