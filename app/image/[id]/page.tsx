'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { mediaUrl } from '@/lib/media';
import Link from 'next/link';
import type { ImageRec, VariationRec, PaletteColor } from '@/lib/types';
import PaletteModal from '@/components/PaletteModal';

export default function ImageDetailPage() {
  const params = useParams();
  const id = params.id as string;
  
  const [image, setImage] = useState<ImageRec | VariationRec | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isEditingId, setIsEditingId] = useState(false);
  const [newId, setNewId] = useState('');
  const [updatingId, setUpdatingId] = useState(false);
  const [paletteModal, setPaletteModal] = useState<{
    isOpen: boolean;
    palette: { colors: PaletteColor[], meta: any } | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    palette: null,
    isLoading: false
  });

  useEffect(() => {
    loadImageData();
  }, [id]);

  const loadImageData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/images');
      if (!response.ok) throw new Error('Failed to load images');
      
      const data = await response.json();
      const foundImage = data.originals.find((img: ImageRec) => img.id === id) || 
                        data.variations.find((img: VariationRec) => img.id === id);
      
      if (!foundImage) {
        setError('Image not found');
      } else {
        setImage(foundImage);
        setNewId(foundImage.id);
      }
    } catch (err) {
      setError('Failed to load image data');
      console.error('Error loading image:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateId = async () => {
    if (!image || !newId.trim() || newId === image.id) return;
    
    try {
      setUpdatingId(true);
      const response = await fetch('/api/images/update-id', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          oldId: image.id, 
          newId: newId.trim() 
        })
      });

      if (!response.ok) {
        throw new Error('Failed to update ID');
      }

      // Update local state
      setImage({ ...image, id: newId.trim() });
      setIsEditingId(false);
      
      // Update URL without page reload
      window.history.replaceState(null, '', `/image/${newId.trim()}`);
      
    } catch (err) {
      console.error('Error updating ID:', err);
      alert('Failed to update ID. Please try again.');
    } finally {
      setUpdatingId(false);
    }
  };

  const handleExtractPalette = async () => {
    if (!image) return;

    setPaletteModal({
      isOpen: true,
      palette: null,
      isLoading: true
    });

    try {
      const response = await fetch('/api/palette/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageId: image.id })
      });

      const result = await response.json();
      
      if (result.success) {
        setPaletteModal({
          isOpen: true,
          palette: result.palette,
          isLoading: false
        });
      } else {
        throw new Error(result.error || 'Failed to extract palette');
      }
    } catch (error) {
      console.error('Palette extraction failed:', error);
      setPaletteModal({
        isOpen: true,
        palette: null,
        isLoading: false
      });
      alert('Failed to extract palette. Please try again.');
    }
  };

  const closePaletteModal = () => {
    setPaletteModal({
      isOpen: false,
      palette: null,
      isLoading: false
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading image...</p>
        </div>
      </div>
    );
  }

  if (error || !image) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">Image not found</h1>
          <Link 
            href="/" 
            className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary/90 transition-colors"
          >
            Back to Gallery
          </Link>
        </div>
      </div>
    );
  }

  return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        {/* Header */}
        <div className="border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex justify-between items-center py-4">
              <div className="flex items-center gap-4">
                <Link 
                  href="/"
                  className="flex items-center gap-2 text-gray-600 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white"
                >
                  <span className="material-symbols-outlined">arrow_back</span>
                  <span>Back to Gallery</span>
                </Link>
                <div className="h-6 w-px bg-gray-300 dark:bg-gray-600" />
                <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
                  {image.id}
                </h1>
              </div>
              
              <div className="flex gap-3">
                <button
                  onClick={handleExtractPalette}
                  className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                >
                  <span className="material-symbols-outlined">palette</span>
                  <span>Extract Palette</span>
                </button>
                <Link
                  href={`/editor/${image.id}`}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                >
                  <span className="material-symbols-outlined">edit</span>
                  <span>Edit</span>
                </Link>
                <Link
                  href={`/generate/${image.id}`}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <span className="material-symbols-outlined">auto_awesome</span>
                  <span>Generate Variations</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Image Display */}
            <div className="space-y-4">
              <div className="bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden flex items-center justify-center p-4">
                <img 
                  src={mediaUrl(image.path)}
                  alt={image.id}
                  className="max-w-full max-h-[70vh] object-contain"
                />
              </div>
              
            </div>

            {/* Image Details */}
            <div className="space-y-6">
              <div className="bg-white dark:bg-gray-800 rounded-lg p-6">
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Image Details</h2>
                <dl className="space-y-3">
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">ID</dt>
                    <dd className="text-sm text-gray-900 dark:text-white font-mono">
                      {isEditingId ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={newId}
                            onChange={(e) => setNewId(e.target.value)}
                            className="px-2 py-1 border border-gray-300 dark:border-gray-600 rounded text-sm font-mono bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                            placeholder="Enter new ID"
                            autoFocus
                          />
                          <button
                            onClick={handleUpdateId}
                            disabled={updatingId || !newId.trim() || newId === image.id}
                            className="px-2 py-1 bg-primary text-white rounded text-xs hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {updatingId ? 'Saving...' : 'Save'}
                          </button>
                          <button
                            onClick={() => {
                              setIsEditingId(false);
                              setNewId(image.id);
                            }}
                            className="px-2 py-1 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 rounded text-xs hover:bg-gray-300 dark:hover:bg-gray-500"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span>{image.id}</span>
                          <button
                            onClick={() => setIsEditingId(true)}
                            className="p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                            title="Edit ID"
                          >
                            <span className="material-symbols-outlined text-sm">edit</span>
                          </button>
                        </div>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Type</dt>
                    <dd className="text-sm text-gray-900 dark:text-white capitalize">{image.type}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Dimensions</dt>
                    <dd className="text-sm text-gray-900 dark:text-white">{image.width} × {image.height}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Created</dt>
                    <dd className="text-sm text-gray-900 dark:text-white">
                      {new Date(image.createdAt).toLocaleString()}
                    </dd>
                  </div>
                  {image.series_tags && (
                    <div>
                      <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Series</dt>
                      <dd className="text-sm text-gray-900 dark:text-white">{image.series_tags}</dd>
                    </div>
                  )}
                  {image.tags && image.tags.length > 0 && (
                    <div>
                      <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Tags</dt>
                      <dd className="text-sm text-gray-900 dark:text-white">
                        <div className="flex flex-wrap gap-1 mt-1">
                          {image.tags.map((tag, index) => (
                            <span 
                              key={index}
                              className="px-2 py-1 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded text-xs"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      </dd>
                    </div>
                  )}
                </dl>
              </div>

              {/* Generation Details (for variations) */}
              {image.type === 'variation' && 'prompt' in image && (
                <div className="bg-white dark:bg-gray-800 rounded-lg p-6">
                  <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Generation Details</h2>
                  <dl className="space-y-3">
                    <div>
                      <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Prompt</dt>
                      <dd className="text-sm text-gray-900 dark:text-white">{image.prompt}</dd>
                    </div>
                    {image.negative_prompt && (
                      <div>
                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Negative Prompt</dt>
                        <dd className="text-sm text-gray-900 dark:text-white">{image.negative_prompt}</dd>
                      </div>
                    )}
                    {image.seed && (
                      <div>
                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Seed</dt>
                        <dd className="text-sm text-gray-900 dark:text-white font-mono">{image.seed}</dd>
                      </div>
                    )}
                    {image.params && (
                      <div>
                        <dt className="text-sm font-medium text-gray-500 dark:text-gray-400">Parameters</dt>
                        <dd className="text-sm text-gray-900 dark:text-white">
                          <pre className="bg-gray-100 dark:bg-gray-700 p-2 rounded text-xs overflow-x-auto">
                            {JSON.stringify(image.params, null, 2)}
                          </pre>
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>
              )}

            </div>
          </div>
        </div>

        {/* Palette Modal */}
        <PaletteModal
          isOpen={paletteModal.isOpen}
          onClose={closePaletteModal}
          palette={paletteModal.palette}
          imageId={id}
          isLoading={paletteModal.isLoading}
        />
      </div>
    );
}