'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { mediaUrl } from '@/lib/media';
import type { ImageRec, VariationRec } from '@/lib/types';
import GenerateControls from '@/components/generate/GenerateControls';
import PreviewPanel from '@/components/generate/PreviewPanel';
import ThumbnailGrid from '@/components/generate/ThumbnailGrid';

export default function GeneratePage() {
  const params = useParams();
  const imageId = params.id as string;
  
  const [originalImage, setOriginalImage] = useState<ImageRec | null>(null);
  const [generatedVariation, setGeneratedVariation] = useState<string | null>(null);
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedVariations, setGeneratedVariations] = useState<VariationRec[]>([]);
  const [selectedVariationId, setSelectedVariationId] = useState<string>('');

  useEffect(() => {
    if (imageId) {
      loadOriginalImage();
      loadGeneratedVariations();
    }
  }, [imageId]);

  const loadOriginalImage = async () => {
    try {
      const response = await fetch('/api/images');
      if (response.ok) {
        const data = await response.json();
        const image = data.originals.find((img: ImageRec) => img.id === imageId);
        setOriginalImage(image);
      }
    } catch (error) {
      console.error('Failed to load original image:', error);
    }
  };

  const loadGeneratedVariations = async () => {
    try {
      const response = await fetch(`/api/variations/${imageId}`);
      if (response.ok) {
        const data = await response.json();
        setGeneratedVariations(data.variations || []);
      }
    } catch (error) {
      console.error('Failed to load variations:', error);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim() || !imageId) return;

    setIsGenerating(true);
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sourceId: imageId,
          prompt: prompt.trim(),
          n: 1
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.variations && data.variations.length > 0) {
          setGeneratedVariation(data.variations[0].path);
          setSelectedVariationId(data.variations[0].id);
          await loadGeneratedVariations(); // Refresh the list
        }
      } else {
        console.error('Generation failed');
      }
    } catch (error) {
      console.error('Generation error:', error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToGallery = async () => {
    // Variations are auto-saved when generated, so this is just a confirmation
    alert('Variation saved to gallery!');
  };

  const handleVariationSelect = (variation: VariationRec) => {
    setGeneratedVariation(variation.path);
    setSelectedVariationId(variation.id);
  };

  if (!originalImage) {
    return (
      <div className="flex h-screen">
        <div className="flex-1 flex items-center justify-center">
          <p className="text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen">
      {/* Side Navigation */}
      <aside className="w-64 bg-[#111121] p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10" 
                 style={{backgroundImage: 'url("https://lh3.googleusercontent.com/aida-public/AB6AXuADP0uZnP9aEyyyDjwwSM1tDbCpUdbSWXn02qU9CbJFzgr86YOqe8EV-SQcL-hJyllD35bI03JTPeSEm5yS9kbFG75xVQTo2LVs76U966EKI9Pn5rmXf-84bIe36ts_377Wp-2Lu4NnWahrVHdt-l2kRSagpHYLX1_9EPwkUB_CgDX87RkyoYwetmsRS4YGFWuqpLG5oBzoHZ66RnjlHsrfjSh1IPJATVHWqYRVq3HhTNZDqyHmFOWHZUNkkTa8pKYbukJ5wEJ14E8")'}}>
            </div>
            <div>
              <h1 className="text-white text-base font-medium">John Doe</h1>
              <p className="text-gray-400 dark:text-gray-400 text-sm">john.doe@email.com</p>
            </div>
          </div>
          <nav className="flex flex-col gap-2">
            <a className="flex items-center gap-3 px-3 py-2 text-white hover:bg-gray-800 dark:hover:bg-gray-800 rounded-lg" href="/">
              <span className="material-symbols-outlined">home</span>
              <span>Home</span>
            </a>
            <a className="flex items-center gap-3 px-3 py-2 text-white hover:bg-gray-800 dark:hover:bg-gray-800 rounded-lg" href="/">
              <span className="material-symbols-outlined">palette</span>
              <span>My Arts</span>
            </a>
            <a className="flex items-center gap-3 px-3 py-2 rounded-lg bg-primary text-white" href="#">
              <span className="material-symbols-outlined">auto_awesome</span>
              <span>AI Generator</span>
            </a>
            <a className="flex items-center gap-3 px-3 py-2 text-white hover:bg-gray-800 dark:hover:bg-gray-800 rounded-lg" href="#">
              <span className="material-symbols-outlined">settings</span>
              <span>Settings</span>
            </a>
          </nav>
        </div>
        <button className="w-full h-10 px-4 bg-primary text-white text-sm font-bold rounded-lg flex items-center justify-center hover:bg-primary/90">
          <span>Upload Art</span>
        </button>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-8 overflow-y-auto bg-[#111121]">
        <header className="mb-8">
          <h1 className="text-white text-4xl font-black tracking-[-0.033em]">AI Variation Generation</h1>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Left Panel: Original Artwork */}
          <PreviewPanel
            title="Your Original Artwork"
            imageUrl={originalImage.path}
            imageAlt="Original artwork"
          />

          {/* Right Panel: AI-Generated Variation */}
          <PreviewPanel
            title="AI-Generated Variation"
            imageUrl={generatedVariation || undefined}
            imageAlt="Generated variation"
            isGenerated={true}
            isLoading={isGenerating}
          />
        </div>

        {/* Controls */}
        <GenerateControls
          prompt={prompt}
          onPromptChange={setPrompt}
          onGenerate={handleGenerate}
          onSave={handleSaveToGallery}
          isGenerating={isGenerating}
          hasGenerated={!!generatedVariation}
        />

        {/* Thumbnail Gallery */}
        <ThumbnailGrid
          variations={generatedVariations}
          onSelect={handleVariationSelect}
          selectedId={selectedVariationId}
          isLoading={isGenerating}
        />
      </main>
    </div>
  );
}
