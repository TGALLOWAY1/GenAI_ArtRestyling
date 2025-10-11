// /components/blend/BlendWorkspace.tsx
// Main blend workspace with canvas preview and controls

'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { mediaUrl } from '@/lib/media';
import type { ImageRec, VariationRec, BlendRec } from '@/lib/types';

interface BlendWorkspaceProps {
  a: ImageRec | VariationRec;
  b: ImageRec | VariationRec;
}

export default function BlendWorkspace({ a, b }: BlendWorkspaceProps) {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgARef = useRef<HTMLImageElement>(null);
  const imgBRef = useRef<HTMLImageElement>(null);
  
  const [t, setT] = useState(0.5);
  const [tempBlends, setTempBlends] = useState<BlendRec[]>([]);
  const [selectedForSave, setSelectedForSave] = useState<Set<string>>(new Set());
  const [isGenerating, setIsGenerating] = useState(false);
  const [batchCount, setBatchCount] = useState(5);
  const [error, setError] = useState<string>('');
  const [imagesLoaded, setImagesLoaded] = useState(false);

  // Debug logging
  useEffect(() => {
    console.log('BlendWorkspace tempBlends updated:', tempBlends);
  }, [tempBlends]);

  // Leave page confirmation
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (tempBlends.length > 0) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [tempBlends]);

  // Load images and setup canvas
  useEffect(() => {
    const loadImages = async () => {
      try {
        const imgA = imgARef.current;
        const imgB = imgBRef.current;
        
        if (!imgA || !imgB) return;

        const loadPromiseA = new Promise<void>((resolve) => {
          imgA.onload = () => resolve();
          imgA.src = mediaUrl(a.path);
        });

        const loadPromiseB = new Promise<void>((resolve) => {
          imgB.onload = () => resolve();
          imgB.src = mediaUrl(b.path);
        });

        await Promise.all([loadPromiseA, loadPromiseB]);
        setImagesLoaded(true);
      } catch (err) {
        setError('Failed to load images');
        console.error('Error loading images:', err);
      }
    };

    loadImages();
  }, [a.path, b.path]);

  // Render canvas preview
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const imgA = imgARef.current;
    const imgB = imgBRef.current;
    
    if (!canvas || !imgA || !imgB || !imagesLoaded) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Calculate canvas size (max 1600px long edge for performance)
    const maxSize = 1600;
    const aspectRatioA = imgA.width / imgA.height;
    const aspectRatioB = imgB.width / imgB.height;
    
    let canvasWidth = Math.max(imgA.width, imgB.width);
    let canvasHeight = Math.max(imgA.height, imgB.height);
    
    if (canvasWidth > maxSize || canvasHeight > maxSize) {
      if (canvasWidth > canvasHeight) {
        canvasWidth = maxSize;
        canvasHeight = maxSize / Math.min(aspectRatioA, aspectRatioB);
      } else {
        canvasHeight = maxSize;
        canvasWidth = maxSize * Math.min(aspectRatioA, aspectRatioB);
      }
    }

    canvas.width = canvasWidth;
    canvas.height = canvasHeight;

    // Clear canvas
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // Calculate contain+center for both images
    const scaleA = Math.min(canvasWidth / imgA.width, canvasHeight / imgA.height);
    const scaleB = Math.min(canvasWidth / imgB.width, canvasHeight / imgB.height);
    
    const scaledWidthA = imgA.width * scaleA;
    const scaledHeightA = imgA.height * scaleA;
    const scaledWidthB = imgB.width * scaleB;
    const scaledHeightB = imgB.height * scaleB;
    
    const offsetXA = (canvasWidth - scaledWidthA) / 2;
    const offsetYA = (canvasHeight - scaledHeightA) / 2;
    const offsetXB = (canvasWidth - scaledWidthB) / 2;
    const offsetYB = (canvasHeight - scaledHeightB) / 2;

    // Draw image A at full opacity
    ctx.globalAlpha = 1;
    ctx.drawImage(imgA, offsetXA, offsetYA, scaledWidthA, scaledHeightA);

    // Draw image B with alpha based on t
    ctx.globalAlpha = t;
    ctx.drawImage(imgB, offsetXB, offsetYB, scaledWidthB, scaledHeightB);
    
    // Reset alpha
    ctx.globalAlpha = 1;
  }, [t, imagesLoaded]);

  // Render canvas when t changes
  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Generate single blend
  const handleSaveCurrent = async () => {
    try {
      setIsGenerating(true);
      setError('');

      console.log('Generating single blend with t:', t);

      const response = await fetch('/api/blends/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aId: a.id,
          bId: b.id,
          count: 1,
          t: t
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate blend');
      }

      const data = await response.json();
      console.log('API response:', data);
      console.log('Adding blends to state:', data.blends);
      setTempBlends(prev => {
        const newBlends = [...prev, ...data.blends];
        console.log('New tempBlends state:', newBlends);
        return newBlends;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error generating blend:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Generate batch blends
  const handleGenerateBatch = async () => {
    try {
      setIsGenerating(true);
      setError('');

      console.log('Generating batch blends, count:', batchCount);

      const response = await fetch('/api/blends/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aId: a.id,
          bId: b.id,
          count: batchCount
        })
      });

      if (!response.ok) {
        throw new Error('Failed to generate batch');
      }

      const data = await response.json();
      console.log('Batch API response:', data);
      console.log('Adding batch blends to state:', data.blends);
      setTempBlends(prev => {
        const newBlends = [...prev, ...data.blends];
        console.log('New tempBlends state after batch:', newBlends);
        return newBlends;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      console.error('Error generating batch:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  // Save selected blends
  const handleSaveSelection = async () => {
    if (selectedForSave.size === 0) return;

    try {
      setIsGenerating(true);
      setError('');

      const response = await fetch('/api/blends/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: Array.from(selectedForSave),
          parentId: a.id, // Use first image as parent
          aId: a.id,
          bId: b.id
        })
      });

      if (!response.ok) {
        throw new Error('Failed to save blends');
      }

      // Remove saved blends from temp list
      setTempBlends(prev => prev.filter(blend => !selectedForSave.has(blend.id)));
      setSelectedForSave(new Set());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Delete blend
  const handleDeleteBlend = async (blendId: string) => {
    try {
      const response = await fetch(`/api/blends/delete?id=${blendId}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Failed to delete blend');
      }

      setTempBlends(prev => prev.filter(blend => blend.id !== blendId));
      setSelectedForSave(prev => {
        const newSet = new Set(prev);
        newSet.delete(blendId);
        return newSet;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  // Swap A/B
  const handleSwap = () => {
    router.push(`/lab?mode=blend&a=${b.id}&b=${a.id}`);
  };

  // Reset slider
  const handleReset = () => {
    setT(0.5);
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] p-lg">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-lg">
          <div>
            <h1 className="text-2xl font-semibold text-[var(--fg-900)]">
              Blend Workspace
            </h1>
            <p className="text-[var(--fg-400)] mt-xs">
              {a.id} + {b.id}
            </p>
            <p className="text-xs text-[var(--fg-500)] mt-xs">
              Debug: tempBlends count = {tempBlends.length}
            </p>
          </div>
          <button
            onClick={() => router.push('/lab')}
            className="btn btn-secondary"
          >
            Back to Lab
          </button>
        </div>

        {/* Error Display */}
        {error && (
          <div className="bg-red-900/20 border border-red-500 text-red-200 p-md mb-lg rounded-lg">
            <strong>Error:</strong> {error}
            <button 
              onClick={() => setError('')}
              className="ml-sm text-red-300 hover:text-red-100"
            >
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
          {/* Canvas Preview */}
          <div className="lg:col-span-2">
            <div className="bg-[var(--bg-secondary)] rounded-lg p-lg">
              <h2 className="text-lg font-semibold text-[var(--fg-900)] mb-md">
                Live Preview
              </h2>
              
              <div className="aspect-square bg-[var(--bg-tertiary)] rounded-lg overflow-hidden mb-md">
                <canvas
                  ref={canvasRef}
                  className="w-full h-full object-contain"
                />
                {/* Hidden images for canvas rendering */}
                <img ref={imgARef} className="hidden" alt="Image A" />
                <img ref={imgBRef} className="hidden" alt="Image B" />
              </div>

              {/* Slider Control */}
              <div className="space-y-md">
                <div>
                  <label className="block text-sm font-medium text-[var(--fg-600)] mb-xs">
                    Blend Amount: {(t * 100).toFixed(0)}%
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={t}
                    onChange={(e) => setT(parseFloat(e.target.value))}
                    className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-[var(--fg-400)] mt-xs">
                    <span>Image A</span>
                    <span>Image B</span>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-sm flex-wrap">
                  <button
                    onClick={handleSwap}
                    className="btn btn-secondary"
                    disabled={isGenerating}
                  >
                    🔄 Swap A/B
                  </button>
                  <button
                    onClick={handleReset}
                    className="btn btn-secondary"
                    disabled={isGenerating}
                  >
                    ↺ Reset
                  </button>
                  <button
                    onClick={handleSaveCurrent}
                    className="btn btn-primary"
                    disabled={isGenerating || !imagesLoaded}
                  >
                    💾 Save Current Frame
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Controls Panel */}
          <div className="space-y-lg">
            {/* Batch Generation */}
            <div className="bg-[var(--bg-secondary)] rounded-lg p-lg">
              <h3 className="text-lg font-semibold text-[var(--fg-900)] mb-md">
                Batch Generation
              </h3>
              
              <div className="space-y-md">
                <div>
                  <label className="block text-sm font-medium text-[var(--fg-600)] mb-xs">
                    Number of frames
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={batchCount}
                    onChange={(e) => setBatchCount(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                    className="w-full p-sm border border-[var(--border)] rounded bg-[var(--bg-tertiary)] text-[var(--fg-900)]"
                  />
                </div>
                
                <button
                  onClick={handleGenerateBatch}
                  className="btn btn-primary w-full"
                  disabled={isGenerating || !imagesLoaded}
                >
                  {isGenerating ? '⏳ Generating...' : `🎬 Generate ${batchCount} Frames`}
                </button>
              </div>
            </div>

            {/* Temp Blends */}
            {tempBlends.length > 0 && (
              <div className="bg-[var(--bg-secondary)] rounded-lg p-lg">
                <h3 className="text-lg font-semibold text-[var(--fg-900)] mb-md">
                  Temporary Blends ({tempBlends.length})
                </h3>
                
                <div className="space-y-sm mb-md">
                  {tempBlends.map((blend) => (
                    <div key={blend.id} className="flex items-center gap-sm p-sm bg-[var(--bg-tertiary)] rounded">
                      <input
                        type="checkbox"
                        checked={selectedForSave.has(blend.id)}
                        onChange={(e) => {
                          const newSet = new Set(selectedForSave);
                          if (e.target.checked) {
                            newSet.add(blend.id);
                          } else {
                            newSet.delete(blend.id);
                          }
                          setSelectedForSave(newSet);
                        }}
                        className="w-4 h-4"
                      />
                      <div className="flex-1 text-sm">
                        <div className="text-[var(--fg-900)]">
                          t={blend.t?.toFixed(2)}
                        </div>
                        <div className="text-[var(--fg-400)] text-xs">
                          {new Date(blend.createdAt).toLocaleTimeString()}
                        </div>
                      </div>
                      <button
                        onClick={() => handleDeleteBlend(blend.id)}
                        className="btn btn-sm btn-error"
                      >
                        🗑️
                      </button>
                    </div>
                  ))}
                </div>

                <div className="space-y-sm">
                  <button
                    onClick={handleSaveSelection}
                    className="btn btn-success w-full"
                    disabled={selectedForSave.size === 0 || isGenerating}
                  >
                    💾 Save Selection ({selectedForSave.size})
                  </button>
                  
                  <div className="text-xs text-[var(--fg-400)] text-center">
                    Unsaved blends will auto-delete in 24h
                  </div>
                </div>
              </div>
            )}

            {/* Debug Info */}
            <div className="bg-[var(--bg-secondary)] rounded-lg p-lg">
              <h3 className="text-lg font-semibold text-[var(--fg-900)] mb-md">
                Debug Info
              </h3>
              <div className="text-sm text-[var(--fg-400)] space-y-xs">
                <div>Images loaded: {imagesLoaded ? 'Yes' : 'No'}</div>
                <div>Is generating: {isGenerating ? 'Yes' : 'No'}</div>
                <div>Temp blends count: {tempBlends.length}</div>
                <div>Selected for save: {selectedForSave.size}</div>
                <div>Current t value: {t}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}