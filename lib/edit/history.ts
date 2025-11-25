import type { EditParams } from '@/lib/types';

export class HistoryManager {
  private history: EditParams[] = [];
  private currentIndex: number = -1;
  private maxHistorySize: number = 50;

  constructor(initialState?: EditParams) {
    if (initialState) {
      this.history.push(initialState);
      this.currentIndex = 0;
    }
  }

  // Push a new state to history
  push(state: EditParams): void {
    // Remove any states after current index (when user made changes after undo)
    this.history = this.history.slice(0, this.currentIndex + 1);
    
    // Add new state
    this.history.push({ ...state });
    this.currentIndex++;
    
    // Limit history size
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
      this.currentIndex--;
    }
  }

  // Undo to previous state
  undo(): EditParams | null {
    if (this.canUndo()) {
      this.currentIndex--;
      return { ...this.history[this.currentIndex] };
    }
    return null;
  }

  // Redo to next state
  redo(): EditParams | null {
    if (this.canRedo()) {
      this.currentIndex++;
      return { ...this.history[this.currentIndex] };
    }
    return null;
  }

  // Check if undo is possible
  canUndo(): boolean {
    return this.currentIndex > 0;
  }

  // Check if redo is possible
  canRedo(): boolean {
    return this.currentIndex < this.history.length - 1;
  }

  // Get current state
  getCurrentState(): EditParams | null {
    if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
      return { ...this.history[this.currentIndex] };
    }
    return null;
  }

  // Get history length
  getHistoryLength(): number {
    return this.history.length;
  }

  // Clear all history
  clear(): void {
    this.history = [];
    this.currentIndex = -1;
  }

  // Reset to initial state
  reset(initialState: EditParams): void {
    this.history = [{ ...initialState }];
    this.currentIndex = 0;
  }

  // Get history info for debugging
  getHistoryInfo(): { length: number; currentIndex: number; canUndo: boolean; canRedo: boolean } {
    return {
      length: this.history.length,
      currentIndex: this.currentIndex,
      canUndo: this.canUndo(),
      canRedo: this.canRedo()
    };
  }
}

// Debounce function for expensive operations
export function debounce<T extends (...args: any[]) => any>(
  func: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeout: NodeJS.Timeout | null = null;
  
  return (...args: Parameters<T>) => {
    if (timeout) {
      clearTimeout(timeout);
    }
    
    timeout = setTimeout(() => {
      func(...args);
    }, wait);
  };
}

// Throttle function for frequent operations
export function throttle<T extends (...args: any[]) => any>(
  func: T,
  limit: number
): (...args: Parameters<T>) => void {
  let inThrottle: boolean = false;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => {
        inThrottle = false;
      }, limit);
    }
  };
}

// Check if two EditParams are equal
export function areEditParamsEqual(a: EditParams, b: EditParams): boolean {
  return (
    a.rotateDeg === b.rotateDeg &&
    a.skewXDeg === b.skewXDeg &&
    a.skewYDeg === b.skewYDeg &&
    a.flipH === b.flipH &&
    a.flipV === b.flipV &&
    a.crop.x === b.crop.x &&
    a.crop.y === b.crop.y &&
    a.crop.w === b.crop.w &&
    a.crop.h === b.crop.h &&
    a.crop.aspect === b.crop.aspect &&
    JSON.stringify(a.perspective) === JSON.stringify(b.perspective)
  );
}

// Create a deep copy of EditParams
export function cloneEditParams(params: EditParams): EditParams {
  return {
    rotateDeg: params.rotateDeg,
    skewXDeg: params.skewXDeg,
    skewYDeg: params.skewYDeg,
    perspective: params.perspective ? {
      tl: [...params.perspective.tl] as [number, number],
      tr: [...params.perspective.tr] as [number, number],
      br: [...params.perspective.br] as [number, number],
      bl: [...params.perspective.bl] as [number, number]
    } : null,
    crop: { ...params.crop },
    canvasZoom: params.canvasZoom,
    canvasOffset: { ...params.canvasOffset },
    flipH: params.flipH,
    flipV: params.flipV
  };
}
