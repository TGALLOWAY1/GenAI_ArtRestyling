import { useState, useEffect, useCallback } from 'react';
import { GenerationManager, GenerationProgress } from '@/lib/generation-manager';
import { VariationRec } from '@/lib/types';

interface UseGenerationManagerOptions {
  onProgress?: (progress: GenerationProgress) => void;
  onComplete?: (variations: any[]) => void;
  onError?: (error: Error) => void;
  autoCleanup?: boolean;
}

interface UseGenerationManagerReturn {
  isGenerating: boolean;
  generationProgress: GenerationProgress;
  currentGenerationId: string | null;
  error: string | null;
  startGeneration: (options: any) => Promise<string>;
  cancelGeneration: () => Promise<boolean>;
  emergencyStop: () => Promise<void>;
  clearError: () => void;
  resetProgress: () => void;
}

/**
 * React hook for managing generation state with comprehensive cleanup
 */
export function useGenerationManager(options: UseGenerationManagerOptions = {}): UseGenerationManagerReturn {
  const { onProgress, onComplete, onError, autoCleanup = true } = options;
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState<GenerationProgress>({
    current: 0,
    total: 0,
    message: '',
    started: false,
    cancelled: false
  });
  const [currentGenerationId, setCurrentGenerationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Progress handler
  const handleProgress = useCallback((progress: GenerationProgress) => {
    setGenerationProgress(progress);
    onProgress?.(progress);
  }, [onProgress]);

  // Completion handler
  const handleComplete = useCallback((variations: any[]) => {
    setIsGenerating(false);
    setCurrentGenerationId(null);
    setTimeout(() => {
      setGenerationProgress(prev => ({
        ...prev,
        message: 'Completed',
        current: prev.cancelled ? prev.current : prev.total,
        cancelled: false
      }));
    }, 2000);
    onComplete?.(variations);
  }, [onComplete]);

  // Error handler
  const handleError = useCallback((error: Error) => {
    setIsGenerating(false);
    setCurrentGenerationId(null);
    setError(error.message);
    setGenerationProgress(prev => ({
      ...prev,
      cancelled: prev.cancelled,
      message: `Error: ${error.message}`
    }));
    onError?.(error);
  }, [onError]);

  // Auto cleanup on unmount
  useEffect(() => {
    if (!autoCleanup) return 'undefined';
    
    return () => {
      if (currentGenerationId) {
        GenerationManager.cancelGeneration(currentGenerationId).catch(console.error);
      }
    };
  }, [currentGenerationId, autoCleanup]);

  // Start generation
  const startGeneration = useCallback(async (options: any): Promise<string> => {
    setIsGenerating(true);
    setError(null);
    setGenerationProgress({
      current: 0,
      total: 0,
      message: 'Starting generation...',
      started: false,
      cancelled: false
    });

    try {
      const generationId = await GenerationManager.startGeneration(
        options,
        handleProgress,
        handleComplete,
        handleError
      );
      
      setCurrentGenerationId(generationId);
      return generationId;
    } catch (error) {
      handleError(error instanceof Error ? error : new Error('Generation failed'));
      throw error;
    }
  }, [handleProgress, handleComplete, handleError]);

  // Cancel generation
  const cancelGeneration = useCallback(async (): Promise<boolean> => {
    if (!currentGenerationId) return false;

    try {
      const success = await GenerationManager.cancelGeneration(currentGenerationId);
      if (success) {
        setIsGenerating(false);
        setCurrentGenerationId(null);
        setError('Generation cancelled by user');
        setGenerationProgress(prev => ({ ...prev, cancelled: true, message: 'Cancelled by user' }));
      }
      return success;
    } catch (error) {
      console.error('Error cancelling generation:', error);
      setError('Failed to cancel generation');
      return false;
    }
  }, [currentGenerationId]);

  // Emergency stop
  const emergencyStop = useCallback(async (): Promise<void> => {
    await GenerationManager.emergencyStopAll();
    setIsGenerating(false);
    setCurrentGenerationId(null);
    setError('Emergency stop executed');
    setGenerationProgress(prev => ({ ...prev, cancelled: true, message: 'Emergency stop' }));
  }, []);

  // Clear error
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  // Reset progress
  const resetProgress = useCallback(() => {
    setGenerationProgress({
      current: 0,
      total: 0,
      message: '',
      started: false,
      cancelled: false
    });
  }, []);

  return {
    isGenerating,
    generationProgress,
    currentGenerationId,
    error,
    startGeneration,
    cancelGeneration,
    emergencyStop,
    clearError,
    resetProgress
  };
}

export default useGenerationManager;
