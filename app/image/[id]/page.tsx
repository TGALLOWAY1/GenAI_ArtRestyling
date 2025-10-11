import { readManifest } from '@/lib/manifest';
import ImageCompareClient from './ImageCompareClient';

interface ImageComparePageProps {
  params: Promise<{ id: string }>;
}

export default async function ImageComparePage({ params }: ImageComparePageProps) {
  const { id } = await params;
  
  try {
    const manifest = await readManifest();
    const variation = manifest.variations.find(v => v.id === id);
    
    if (!variation) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Image not found</h1>
            <a 
              href="/gallery" 
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Back to Gallery
            </a>
          </div>
        </div>
      );
    }
    
    const original = manifest.originals.find(o => o.id === variation.parentId);
    
    if (!original) {
      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">Original image not found</h1>
            <a 
              href="/gallery" 
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
            >
              Back to Gallery
            </a>
          </div>
        </div>
      );
    }

    return <ImageCompareClient variation={variation} original={original} />;
  } catch (error) {
    console.error('Failed to load image data:', error);
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Error loading image</h1>
          <p className="text-gray-600 mb-4">Something went wrong while loading the image data.</p>
          <a 
            href="/gallery" 
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to Gallery
          </a>
        </div>
      </div>
    );
  }
}

