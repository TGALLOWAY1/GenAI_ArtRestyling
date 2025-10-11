"use client";

import { useState, useEffect } from 'react';
import { VariationRec, ImageRec } from '@/lib/types';
import { BarChart3, TrendingUp, TrendingDown, Info } from 'lucide-react';

interface MetricsPanelProps {
  variation: VariationRec;
  original?: ImageRec;
  isOpen: boolean;
  onClose: () => void;
}

export default function MetricsPanel({ variation, original, isOpen, onClose }: MetricsPanelProps) {
  const [metrics, setMetrics] = useState<{
    styleSimilarity?: number;
    structuralChange?: number;
    loading: boolean;
  }>({ loading: false });

  const [featureFlag, setFeatureFlag] = useState(false);

  useEffect(() => {
    // Check if metrics feature is enabled (this would be a feature flag in a real app)
    const isEnabled = process.env.NODE_ENV === 'development' || 
                     localStorage.getItem('enable-metrics') === 'true';
    setFeatureFlag(isEnabled);
  }, []);

  const calculateMetrics = async () => {
    if (!original || !variation) return;

    setMetrics(prev => ({ ...prev, loading: true }));

    try {
      // In a real implementation, this would call an API that:
      // 1. Extracts features from both images
      // 2. Calculates style similarity (e.g., color histogram, texture features)
      // 3. Calculates structural change (e.g., SSIM, LPIPS, edge differences)
      
      // For now, we'll simulate the calculation
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Simulate metrics based on parameters
      const styleSimilarity = Math.max(0.3, Math.min(0.95, 
        0.8 - (variation.denoise_strength || 0.5) * 0.3 + 
        (variation.ip_adapter_weight || 0.7) * 0.2
      ));
      
      const structuralChange = Math.max(0.1, Math.min(0.9,
        (variation.denoise_strength || 0.5) * 0.8 +
        (variation.guidance_scale || 7) * 0.02
      ));

      setMetrics({
        styleSimilarity: Math.round(styleSimilarity * 100) / 100,
        structuralChange: Math.round(structuralChange * 100) / 100,
        loading: false
      });
    } catch (error) {
      console.error('Failed to calculate metrics:', error);
      setMetrics({ loading: false });
    }
  };

  const getSimilarityColor = (value: number) => {
    if (value >= 0.8) return 'text-green-600';
    if (value >= 0.6) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getChangeColor = (value: number) => {
    if (value >= 0.7) return 'text-blue-600';
    if (value >= 0.4) return 'text-yellow-600';
    return 'text-green-600';
  };

  const getSimilarityIcon = (value: number) => {
    if (value >= 0.8) return <TrendingUp size={16} className="text-green-600" />;
    if (value >= 0.6) return <TrendingUp size={16} className="text-yellow-600" />;
    return <TrendingDown size={16} className="text-red-600" />;
  };

  const getChangeIcon = (value: number) => {
    if (value >= 0.7) return <TrendingUp size={16} className="text-blue-600" />;
    if (value >= 0.4) return <TrendingUp size={16} className="text-yellow-600" />;
    return <TrendingDown size={16} className="text-green-600" />;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black bg-opacity-50" onClick={onClose} />
      
      <div className="relative bg-white rounded-lg shadow-xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <BarChart3 size={24} className="text-blue-600" />
              <h2 className="text-xl font-semibold text-gray-900">Variation Metrics</h2>
            </div>
            <button
              onClick={onClose}
              className="p-2 text-gray-600 hover:text-gray-900"
            >
              ×
            </button>
          </div>

          {!featureFlag ? (
            /* Feature Flag Off */
            <div className="text-center py-12">
              <div className="text-gray-500 text-lg mb-4">Metrics Feature Disabled</div>
              <p className="text-gray-400 text-sm mb-6">
                Style similarity and structural change metrics are not available.
                This feature is currently in development.
              </p>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-left">
                <div className="flex items-start gap-3">
                  <Info size={20} className="text-yellow-600 mt-0.5" />
                  <div className="text-sm text-yellow-800">
                    <div className="font-medium mb-2">Planned Metrics:</div>
                    <ul className="space-y-1 text-xs">
                      <li>• <strong>Style Similarity:</strong> Color histogram cosine similarity, texture analysis</li>
                      <li>• <strong>Structural Change:</strong> SSIM, LPIPS, edge difference analysis</li>
                      <li>• <strong>CLIP Similarity:</strong> Text-image embedding comparison (if available)</li>
                    </ul>
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  localStorage.setItem('enable-metrics', 'true');
                  setFeatureFlag(true);
                }}
                className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
              >
                Enable Experimental Metrics
              </button>
            </div>
          ) : (
            /* Metrics Content */
            <div className="space-y-6">
              {/* Variation Info */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-sm font-medium text-gray-900 mb-2">Variation Info</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-600">ID:</span>
                    <span className="ml-2 font-mono text-xs">{variation.id}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Seed:</span>
                    <span className="ml-2">{variation.seed || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">Denoise:</span>
                    <span className="ml-2">{variation.denoise_strength || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="text-gray-600">IP Weight:</span>
                    <span className="ml-2">{variation.ip_adapter_weight || 'N/A'}</span>
                  </div>
                </div>
              </div>

              {/* Calculate Button */}
              {!metrics.styleSimilarity && !metrics.loading && (
                <div className="text-center">
                  <button
                    onClick={calculateMetrics}
                    className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 mx-auto"
                  >
                    <BarChart3 size={16} />
                    Calculate Metrics
                  </button>
                  <p className="text-xs text-gray-500 mt-2">
                    This will analyze the variation against the original image
                  </p>
                </div>
              )}

              {/* Loading State */}
              {metrics.loading && (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
                  <p className="text-gray-600">Calculating metrics...</p>
                  <p className="text-xs text-gray-500 mt-1">
                    Analyzing style similarity and structural changes
                  </p>
                </div>
              )}

              {/* Metrics Results */}
              {metrics.styleSimilarity !== undefined && !metrics.loading && (
                <div className="space-y-6">
                  {/* Style Similarity */}
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {getSimilarityIcon(metrics.styleSimilarity)}
                        <h3 className="text-sm font-medium text-gray-900">Style Similarity</h3>
                      </div>
                      <span className={`text-lg font-bold ${getSimilarityColor(metrics.styleSimilarity)}`}>
                        {Math.round(metrics.styleSimilarity * 100)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                      <div 
                        className="bg-green-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${metrics.styleSimilarity * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-600">
                      Measures how well the variation preserves the original's style, colors, and artistic approach.
                      Higher values indicate better style preservation.
                    </p>
                    <div className="mt-2 text-xs">
                      <span className={`px-2 py-1 rounded ${
                        metrics.styleSimilarity >= 0.8 ? 'bg-green-100 text-green-800' :
                        metrics.styleSimilarity >= 0.6 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-red-100 text-red-800'
                      }`}>
                        {metrics.styleSimilarity >= 0.8 ? 'Excellent' :
                         metrics.styleSimilarity >= 0.6 ? 'Good' : 'Low'}
                      </span>
                    </div>
                  </div>

                  {/* Structural Change */}
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {getChangeIcon(metrics.structuralChange)}
                        <h3 className="text-sm font-medium text-gray-900">Structural Change</h3>
                      </div>
                      <span className={`text-lg font-bold ${getChangeColor(metrics.structuralChange)}`}>
                        {Math.round(metrics.structuralChange * 100)}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2 mb-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{ width: `${metrics.structuralChange * 100}%` }}
                      />
                    </div>
                    <p className="text-xs text-gray-600">
                      Measures how much the variation changes the original's structure, composition, and form.
                      Higher values indicate more significant structural transformation.
                    </p>
                    <div className="mt-2 text-xs">
                      <span className={`px-2 py-1 rounded ${
                        metrics.structuralChange >= 0.7 ? 'bg-blue-100 text-blue-800' :
                        metrics.structuralChange >= 0.4 ? 'bg-yellow-100 text-yellow-800' :
                        'bg-green-100 text-green-800'
                      }`}>
                        {metrics.structuralChange >= 0.7 ? 'High Change' :
                         metrics.structuralChange >= 0.4 ? 'Moderate Change' : 'Low Change'}
                      </span>
                    </div>
                  </div>

                  {/* Interpretation */}
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                    <h3 className="text-sm font-medium text-gray-900 mb-2">Interpretation</h3>
                    <div className="text-xs text-gray-600 space-y-2">
                      <p>
                        <strong>Style Similarity {Math.round(metrics.styleSimilarity * 100)}%:</strong> {
                          metrics.styleSimilarity >= 0.8 ? 'Excellent style preservation - the variation maintains the original\'s artistic style very well.' :
                          metrics.styleSimilarity >= 0.6 ? 'Good style preservation - some style elements are maintained.' :
                          'Low style preservation - the variation has diverged significantly from the original style.'
                        }
                      </p>
                      <p>
                        <strong>Structural Change {Math.round(metrics.structuralChange * 100)}%:</strong> {
                          metrics.structuralChange >= 0.7 ? 'High structural transformation - significant changes to form and composition.' :
                          metrics.structuralChange >= 0.4 ? 'Moderate structural change - some transformation while maintaining recognizable elements.' :
                          'Low structural change - minimal transformation from the original.'
                        }
                      </p>
                      <div className="mt-3 p-2 bg-blue-50 rounded text-xs">
                        <strong>Tip:</strong> For character evolution, aim for high style similarity (0.7+) with moderate to high structural change (0.4-0.8) to maintain artistic consistency while creating distinct variations.
                      </div>
                    </div>
                  </div>

                  {/* Recalculate Button */}
                  <div className="text-center">
                    <button
                      onClick={calculateMetrics}
                      className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 text-sm"
                    >
                      Recalculate Metrics
                    </button>
                  </div>
                </div>
              )}

              {/* Experimental Notice */}
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <Info size={16} className="text-yellow-600 mt-0.5" />
                  <div className="text-xs text-yellow-800">
                    <div className="font-medium mb-1">Experimental Feature</div>
                    <p>
                      These metrics are calculated using simulated algorithms for demonstration purposes.
                      In a production environment, they would use advanced computer vision techniques
                      such as CLIP embeddings, SSIM, LPIPS, and color histogram analysis.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
