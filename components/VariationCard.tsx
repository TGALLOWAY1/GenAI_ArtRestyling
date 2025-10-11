'use client';

// /components/VariationCard.tsx
// === CURSOR: PURPOSE === Renders a variation tile with robust fallbacks
// Shows saved status, allows save/delete actions with optimistic updates

import { VariationRec } from '@/lib/types';
import { mediaUrl } from '@/lib/media';
import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';

const BC_NAME = "gallery-updates";

interface VariationCardProps {
  variation: VariationRec;
  onSave?: (id: string, saved: boolean) => void;
  onDelete?: (id: string) => void;
  onViewParams?: (variation: VariationRec) => void;
  onSaveAsPreset?: (variation: VariationRec) => void;
  onBlend?: (variationId: string) => void;
  onGenerateMore?: (id: string) => void; // "moreLikeThis"
  onCompare?: (id: string) => void;      // "compare"
  showChips?: boolean;
}

export default function VariationCard({ 
  variation, 
  onSave, 
  onDelete,
  onViewParams,
  onSaveAsPreset,
  onBlend,
  onGenerateMore,
  onCompare,
  showChips = true
}: VariationCardProps) {
  const [saved, setSaved] = useState(!!variation.saved);
  const [imageError, setImageError] = useState(false);
  const bc = useMemo(() => typeof window !== "undefined" ? new BroadcastChannel(BC_NAME) : null, []);
  const router = useRouter();

  const handleSave = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !saved;
    setSaved(next); // optimistic update
    
    try {
      const res = await fetch("/api/variations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: variation.id, saved: next })
      });
      
      const data = await res.json();
      if (!res.ok || !data?.variation) {
        throw new Error(data?.error || "failed");
      }
      
      const updated = data.variation;

      // Dispatch cross-component + cross-tab signals
      const evt = new CustomEvent("variation:saved", { detail: updated });
      window.dispatchEvent(evt);
      bc?.postMessage({ type: "variation:saved", payload: updated });

      // Call the original onSave callback if provided
      onSave?.(variation.id, next);

    } catch (error) {
      // revert optimistic update
      setSaved(!next);
      const evt = new CustomEvent("toast:error", { detail: "Failed to save variation" });
      window.dispatchEvent(evt);
      console.error('Failed to save variation:', error);
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('Are you sure you want to delete this variation?')) {
      onDelete?.(variation.id);
    }
  };

  const handleViewDetails = (e: React.MouseEvent) => {
    e.stopPropagation();
    router.push(`/image/${variation.id}`);
  };

  const handleGenerateMore = (e: React.MouseEvent) => {
    e.stopPropagation();
    onGenerateMore?.(variation.id);
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.stopPropagation();
    onCompare?.(variation.id);
  };

  return (
    <div className="relative group">
      {/* Image */}
      <div className="aspect-square bg-[var(--bg-tertiary)] rounded-lg overflow-hidden">
        {imageError ? (
          <div className="w-full h-full flex items-center justify-center bg-gray-200">
            <div className="text-center text-gray-500">
              <div className="text-2xl mb-2">📷</div>
              <div className="text-xs">Failed to load</div>
            </div>
          </div>
        ) : (
          <>
            <img
              src={mediaUrl(variation.path)}
              alt={`Variation ${variation.id}`}
              className="w-full h-full object-cover"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                console.error('❌ VariationCard image failed:', variation.path);
                setImageError(true);
                target.src = '/placeholder.svg';
              }}
            />
          </>
        )}
      </div>

      {/* Overlay Actions */}
      <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2">
        <button
          onClick={handleViewDetails}
          className="btn btn-sm btn-secondary"
          title="View details"
          aria-label="View details"
        >
          👁️
        </button>
        
        <button
          onClick={handleSave}
          className={`
            btn btn-sm
            ${saved ? 'btn-success' : 'btn-primary'}
          `}
          title={saved ? 'Unsave variation' : variation.isTemporary ? 'Save variation permanently' : 'Save variation'}
          aria-label={saved ? 'Unsave variation' : variation.isTemporary ? 'Save variation permanently' : 'Save variation'}
        >
          {saved ? '✓' : '💾'}
        </button>
        
        {onSaveAsPreset && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onSaveAsPreset(variation);
            }}
            className="btn btn-sm btn-secondary"
            title="Save as preset"
            aria-label="Save as preset"
          >
            ⭐
          </button>
        )}
        
        {onViewParams && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewParams(variation);
            }}
            className="btn btn-sm btn-secondary"
            title="View parameters"
            aria-label="View parameters"
          >
            ⚙️
          </button>
        )}
        
        {onBlend && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onBlend(variation.id);
            }}
            className="btn btn-sm btn-secondary"
            title="Blend with another"
            aria-label="Blend with another"
          >
            🔀
          </button>
        )}
        
        {onGenerateMore && (
          <button
            onClick={handleGenerateMore}
            className="btn btn-sm btn-secondary"
            title="More like this"
            aria-label="More like this"
          >
            🔄
          </button>
        )}
        
        {onCompare && (
          <button
            onClick={handleCompare}
            className="btn btn-sm btn-secondary"
            title="Compare"
            aria-label="Compare"
          >
            ⚖️
          </button>
        )}
        
        <button
          onClick={handleDelete}
          className="btn btn-sm btn-error"
          title="Delete variation"
          aria-label="Delete variation"
        >
          🗑️
        </button>
      </div>

      {/* Status Badges */}
      <div className="absolute top-2 right-2 flex gap-1">
        {variation.isTemporary && !saved && (
          <div className="w-4 h-4 bg-orange-500 rounded-full flex items-center justify-center" title="Temporary - not saved">
            <span className="text-xs text-white">T</span>
          </div>
        )}
        {saved && (
          <div className="w-4 h-4 bg-[var(--success)] rounded-full flex items-center justify-center" title="Saved">
            <span className="text-xs text-white">✓</span>
          </div>
        )}
      </div>

      {/* Chips */}
      {showChips && (
        <div className="absolute bottom-2 left-2 right-2 flex flex-wrap gap-1">
          {variation.steps && (
            <div className="bg-black/70 text-white text-xs px-1 py-0.5 rounded">
              {variation.steps}s
            </div>
          )}
          {variation.guidance_scale && (
            <div className="bg-black/70 text-white text-xs px-1 py-0.5 rounded">
              CFG{variation.guidance_scale}
            </div>
          )}
          {variation.denoise_strength && (
            <div className="bg-black/70 text-white text-xs px-1 py-0.5 rounded">
              D{variation.denoise_strength}
            </div>
          )}
          {variation.ip_adapter_weight && (
            <div className="bg-black/70 text-white text-xs px-1 py-0.5 rounded">
              IP{variation.ip_adapter_weight}
            </div>
          )}
          {variation.seed && (
            <div className="bg-black/70 text-white text-xs px-1 py-0.5 rounded">
              S{variation.seed}
            </div>
          )}
          {variation.paramsHash && (
            <div className="bg-black/70 text-white text-xs px-1 py-0.5 rounded" title="Params Hash">
              {variation.paramsHash.slice(0, 4)}
            </div>
          )}
        </div>
      )}

      {/* Metadata */}
      <div className="mt-sm px-1">
        <div className="text-xs text-[var(--fg-400)]">
          {variation.width}×{variation.height}
        </div>
        {variation.prompt && (
          <div className="text-xs text-[var(--fg-300)] truncate mt-xs">
            {variation.prompt.slice(0, 30)}...
          </div>
        )}
        {/* Show datetime for temporary variations */}
        {variation.isTemporary && !variation.saved && (
          <div className="text-xs text-[var(--fg-500)] mt-xs">
            {new Date(variation.createdAt).toLocaleString()}
          </div>
        )}
      </div>
    </div>
  );
}