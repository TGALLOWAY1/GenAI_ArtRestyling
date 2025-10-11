/**
 * Modular Generation Manager with Robust Stop Functionality
 * 
 * This module provides a centralized, robust system for managing generation
 * operations with multiple fallback mechanisms and proper cleanup.
 */

export interface GenerationOptions {
  sourceId: string;
  prompt: string;
  negative_prompt?: string;
  params: Record<string, any>;
  batch?: number;
}

export interface GenerationProgress {
  current: number;
  total: number;
  message: string;
  started: boolean;
  cancelled: boolean;
}

export interface GenerationState {
  id: string;
  isActive: boolean;
  abortController: AbortController;
  progress: GenerationProgress;
  startTime: number;
  promptId?: string;
  serverStreamActive: boolean;
}

class GenerationManagerClass {
  private activeGenerations: Map<string, GenerationState> = new Map();
  private globalAbortController?: AbortController;
  
  /**
   * Start a new generation with comprehensive abort support
   */
  async startGeneration(
    options: GenerationOptions,
    onProgress?: (progress: GenerationProgress) => void,
    onComplete?: (variations: any[]) => void,
    onError?: (error: Error) => void
  ): Promise<string> {
    const generationId = `gen_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const abortController = new AbortController();
    
    const state: GenerationState = {
      id: generationId,
      isActive: true,
      abortController,
      progress: {
        current: 0,
        total: options.batch || 1,
        message: 'Starting generation...',
        started: false,
        cancelled: false
      },
      startTime: Date.now(),
      serverStreamActive: false
    };
    
    this.activeGenerations.set(generationId, state);
    
    // Update progress callback
    const updateProgress = (progress: Partial<GenerationProgress>) => {
      if (!this.activeGenerations.has(generationId)) return;
      
      const currentState = this.activeGenerations.get(generationId)!;
      currentState.progress = { ...currentState.progress, ...progress };
      onProgress?.(currentState.progress);
    };
    
    try {
      updateProgress({ message: 'Connecting to generation service...', started: true });
      
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceId: options.sourceId,
          prompt: options.prompt,
          batch: options.batch || 1,
          params: options.params
        }),
        signal: abortController.signal
      });
      
      if (!response.ok) {
        throw new Error(`Generation request failed: ${response.status}`);
      }
      
      // Handle streaming response with proper abort support
      await this.handleStreamResponse(
        generationId,
        response,
        abortController,
        updateProgress,
        onComplete,
        onError
      );
      
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error('Unknown generation error');
      
      // Check if this is an abort error
      if (errorObj.name === 'AbortError' || errorObj.message.includes('aborted')) {
        updateProgress({ message: 'Generation cancelled by user', cancelled: true });
        // Trigger server-side cleanup
        await this.performServerCleanup(generationId);
      } else {
        updateProgress({ message: `Error: ${errorObj.message}` });
        onError?.(errorObj);
      }
    } finally {
      // Cleanup generation state
      const state = this.activeGenerations.get(generationId);
      if (state) {
        state.isActive = false;
        state.progress.message = state.progress.cancelled ? 'Generation cancelled' : 'Generation completed';
        
        // Keep state briefly for UI cleanup, then remove
        setTimeout(() => {
          this.activeGenerations.delete(generationId);
        }, 5000);
      }
    }
    
    return generationId;
  }
  
  /**
   * Cancel a specific generation with fallbacks
   */
  async cancelGeneration(generationId: string): Promise<boolean> {
    const state = this.activeGenerations.get(generationId);
    if (!state || !state.isActive) {
      return false;
    }
    
    // Set cancelled flag immediately
    state.progress.cancelled = true;
    state.progress.message = 'Cancelling generation...';
    
    try {
      // Primary method: Abort the fetch request
      state.abortController.abort();
      
      // Fallback methods: Server-side interruption and cleanup
      await Promise.allSettled([
        this.performServerCleanup(generationId),
        this.interruptComfyUIQueue(),
        this.clearGenerationEndpoint()
      ]);
      
      state.isActive = false;
      state.progress.message = 'Generation cancelled';
      
      return true;
    } catch (error) {
      console.error('Error cancelling generation:', error);
      // Still mark as cancelled even if cleanup failed
      state.isActive = false;
      state.progress.cancelled = true;
      return true;
    }
  }
  
  /**
   * Handle streaming response with robust abort support
   */
  private async handleStreamResponse(
    generationId: string,
    response: Response,
    abortController: AbortController,
    updateProgress: (progress: Partial<GenerationProgress>) => void,
    onComplete?: (variations: any[]) => void,
    onError?: (error: Error) => void
  ): Promise<void> {
    const state = this.activeGenerations.get(generationId);
    if (!state) return;
    
    state.serverStreamActive = true;
    const decoder = new TextDecoder();
    const reader = response.body?.getReader();
    
    if (!reader) {
      throw new Error('No response stream available');
    }
    
    let buffer = '';
    const variations: any[] = [];
    
    try {
      while (true) {
        // Check if generation was cancelled
        if (abortController.signal.aborted || !state.isActive) {
          reader.cancel();
          throw new Error('Generation aborted by user');
        }
        
        const { done, value } = await reader.read();
        if (done) break;
        
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        
        for (const line of lines) {
          if (!line.trim()) continue;
          
          try {
            const data = JSON.parse(line);
            this.handleStreamEvent(generationId, data, updateProgress, variations);
          } catch (parseError) {
            console.warn('Failed to parse streaming data:', parseError);
          }
        }
      }
      
      // Mark as completed
      if (state.isActive && !state.progress.cancelled) {
        updateProgress({
          current: state.progress.total,
          message: `Completed ${state.progress.total} variations`
        });
        onComplete?.(variations);
      }
      
    } catch (error) {
      if (error instanceof Error && error.message.includes('aborted')) {
        updateProgress({ message: 'Generation cancelled by user', cancelled: true });
      } else {
        const errorObj = error instanceof Error ? error : new Error('Stream processing error');
        updateProgress({ message: `Error: ${errorObj.message}` });
        onProgress?.(state.progress);
        throw errorObj;
      }
    } finally {
      state.serverStreamActive = false;
    }
  }
  
  /**
   * Handle individual stream events
   */
  private handleStreamEvent(
    generationId: string,
    data: any,
    updateProgress: (progress: Partial<GenerationProgress>) => void,
    variations: any[]
  ): void {
    const state = this.activeGenerations.get(generationId);
    if (!state || state.progress.cancelled) return;
    
    switch (data.type) {
      case "start":
        updateProgress({
          current: 0,
          total: data.total,
          message: 'Generating variations...'
        });
        break;
        
      case "progress":
        updateProgress({
          current: data.index + 1,
          message: `Generating variation ${data.index + 1} of ${data.total}...`
        });
        break;
        
      case "variation":
        variations.push(data.data);
        break;
        
      case "done":
        updateProgress({
          current: data.total,
          message: `Completed ${data.total} variations`
        });
        break;
        
      case "error":
        throw new Error(data.message || 'Generation failed');
    }
  }
  
  /**
   * Server-side cleanup with multiple fallback strategies
   */
  private async performServerCleanup(generationId: string): Promise<void> {
    try {
      // Strategy 1: Send interrupt signal to generation endpoint
      await fetch('/api/generate/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ generationId }),
        // Use a short timeout to avoid hanging
        signal: AbortSignal.timeout(1000)
      }).catch(() => {
        // Ignore errors - this is a best-effort cleanup
      });
      
      // Strategy 2: Interrupt ComfyUI queue
      await this.interruptComfyUIQueue();
      
      // Strategy 3: Clear any pending state
      await this.clearGenerationEndpoint();
      
    } catch (error) {
      console.warn('Server cleanup failed:', error);
      // Don't throw - cleanup is best-effort
    }
  }
  
  /**
   * Interrupt ComfyUI queue with timeout protection
   */
  private async interruptComfyUIQueue(): Promise<void> {
    try {
      const response = await fetch('/api/comfy-interrupt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(2000)
      });
      
      if (response.ok) {
        console.log('ComfyUI queue interrupted successfully');
      }
    } catch (error) {
      console.warn('Failed to interrupt ComfyUI queue:', error);
    }
  }
  
  /**
   * Clear generation endpoint state
   */
  private async clearGenerationEndpoint(): Promise<void> {
    try {
      await fetch('/api/generate/clear-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(1000)
      }).catch(() => {
        // Ignore errors - this endpoint might not exist
      });
    } catch (error) {
      // Silent fail for optional cleanup
    }
  }
  
  /**
   * Get current generation state
   */
  getGenerationState(generationId: string): GenerationState | undefined {
    return this.activeGenerations.get(generationId);
  }
  
  /**
   * Get all active generations
   */
  getActiveGenerations(): GenerationState[] {
    return Array.from(this.activeGenerations.values()).filter(s => s.isActive);
  }
  
  /**
   * Emergency stop: Cancel all generations
   */
  async emergencyStopAll(): Promise<void> {
    const activeStates = this.getActiveGenerations();
    
    await Promise.allSettled(
      activeStates.map(state => this.cancelGeneration(state.id))
    );
    
    // Also try server-side emergency stop
    try {
      await fetch('/api/generate/emergency-stop', {
        method: 'POST',
        signal: AbortSignal.timeout(2000)
      });
    } catch (error) {
      console.warn('Emergency stop failed:', error);
    }
  }
}

// Export singleton instance
export const GenerationManager = new GenerationManagerClass();

// Export convenience functions
export const startGeneration = GenerationManager.startGeneration.bind(GenerationManager);
export const cancelGeneration = GenerationManager.cancelGeneration.bind(GenerationManager);
export const getGenerationState = GenerationManager.getGenerationState.bind(GenerationManager);
export const getActiveGenerations = GenerationManager.getActiveGenerations.bind(GenerationManager);
export const emergencyStopAll = GenerationManager.emergencyStopAll.bind(GenerationManager);
