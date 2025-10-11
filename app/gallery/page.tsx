import { ImageRec, VariationRec } from '@/lib/types';

// Server-side data fetching
async function getImages() {
  try {
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000';
    const response = await fetch(`${baseUrl}/api/images`, {
      cache: 'no-store'
    });
    
    if (response.ok) {
      return await response.json();
    }
    return { originals: [], variations: [] };
  } catch (error) {
    console.error('Failed to fetch images:', error);
    return { originals: [], variations: [] };
  }
}

export default async function GalleryPage() {
  const { originals, variations } = await getImages();

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">Art Gallery</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Originals Section */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Original Images ({originals.length})</h2>
            <div className="grid grid-cols-2 gap-4">
              {originals.map((original: ImageRec) => (
                <div key={original.id} className="bg-white rounded-lg shadow p-4">
                  <img
                    src={`/api/media/${encodeURIComponent(original.path.replace(/^\//, ''))}`}
                    alt={`Original ${original.id}`}
                    className="w-full h-32 object-cover rounded mb-2"
                  />
                  <p className="text-sm text-gray-600">ID: {original.id}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Variations Section */}
          <div>
            <h2 className="text-2xl font-semibold mb-4">Variations ({variations.length})</h2>
            <div className="grid grid-cols-2 gap-4">
              {variations.map((variation: VariationRec) => (
                <div key={variation.id} className="bg-white rounded-lg shadow p-4">
                  <img
                    src={`/api/media/${encodeURIComponent(variation.path.replace(/^\//, ''))}`}
                    alt={`Variation ${variation.id}`}
                    className="w-full h-32 object-cover rounded mb-2"
                  />
                  <p className="text-sm text-gray-600">ID: {variation.id}</p>
                  <p className="text-xs text-gray-500">Parent: {variation.parentId}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}