'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'next/navigation';
import { mediaUrl } from '@/lib/media';
import type { ImageRec, EditParams } from '@/lib/types';
import { createDefaultEditParams, hasTransformChanges, requiresClientRendering, getSimpleOps } from '@/lib/edit/transform';
import { HistoryManager, cloneEditParams } from '@/lib/edit/history';
import EditorToolbar from '@/components/editor/EditorToolbar';
import ToolSidebar from '@/components/editor/ToolSidebar';
import OptionsPanel from '@/components/editor/OptionsPanel';
import EditorCanvas from '@/components/editor/EditorCanvas';
import TransformCanvas from '@/components/editor/TransformCanvas';

export default function EditorPage() {
  const params = useParams();
  const imageId = params.id as string;
  
  const [originalImage, setOriginalImage] = useState<ImageRec | null>(null);
  const [activeTool, setActiveTool] = useState<'transform' | 'edge-detection' | 'color-palette'>('transform');
  const [editParams, setEditParams] = useState<EditParams>(createDefaultEditParams());
  const [historyManager, setHistoryManager] = useState<HistoryManager | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  // Edge detection state
  const [edgeThreshold, setEdgeThreshold] = useState(0.5);
  const [noiseThreshold, setNoiseThreshold] = useState(0.5);
  const [colorPalette, setColorPalette] = useState<string[]>([]);
  
  // Computed values
  const hasChanges = hasTransformChanges(editParams);
  const canUndo = historyManager?.canUndo() || false;
  const canRedo = historyManager?.canRedo() || false;

  useEffect(() => {
    if (imageId) {
      loadOriginalImage();
      generateColorPalette();
    }
  }, [imageId]);

  const loadOriginalImage = async () => {
    try {
      const response = await fetch('/api/images');
      if (response.ok) {
        const data = await response.json();
        const image = data.originals.find((img: ImageRec) => img.id === imageId);
        setOriginalImage(image);
        
        // Initialize edit params from draft or create default
        const initialParams = image?.draftEditParams || createDefaultEditParams();
        setEditParams(initialParams);
        
        // Initialize history manager
        const history = new HistoryManager(initialParams);
        setHistoryManager(history);
      }
    } catch (error) {
      console.error('Failed to load original image:', error);
    }
  };

  const generateColorPalette = () => {
    // Generate a random color palette for demo
    const colors = [
      '#FF5733', '#33FF57', '#3357FF', '#FF33A1', 
      '#A133FF', '#FFFF33', '#33FFF3', '#FF9633'
    ];
    setColorPalette(colors);
  };

  // Handle edit params changes
  const handleEditParamsChange = useCallback((newParams: EditParams) => {
    setEditParams(newParams);
    
    // Auto-save draft state (would be implemented with API call)
    if (imageId) {
      // updateDraftEditParams(imageId, newParams).catch(console.error);
      console.log('Auto-saving draft params:', newParams);
    }
  }, [imageId]);

  // Handle undo/redo
  const handleUndo = useCallback(() => {
    if (historyManager?.canUndo()) {
      const previousState = historyManager.undo();
      if (previousState) {
        setEditParams(previousState);
      }
    }
  }, [historyManager]);

  const handleRedo = useCallback(() => {
    if (historyManager?.canRedo()) {
      const nextState = historyManager.redo();
      if (nextState) {
        setEditParams(nextState);
      }
    }
  }, [historyManager]);

  // Push state to history (called on drag end, etc.)
  const pushToHistory = useCallback(() => {
    if (historyManager) {
      historyManager.push(cloneEditParams(editParams));
    }
  }, [historyManager, editParams]);

  // Save as variant
  const handleSaveAsVariant = useCallback(async () => {
    if (!originalImage || isSaving) return;
    
    setIsSaving(true);
    try {
      const bakedEditParams = cloneEditParams(editParams);
      const needsClientRendering = requiresClientRendering(editParams);
      
      let dataUrl: string | undefined;
      let simpleOps: any;
      
      if (needsClientRendering) {
        // Client-side rendering for skew/perspective
        // This would be implemented with canvas.toDataURL()
        dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='; // placeholder
      } else {
        // Server-side rendering for simple operations
        simpleOps = getSimpleOps(editParams);
      }
      
      const response = await fetch('/api/images/edit/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageId: originalImage.id,
          bakedEditParams,
          dataUrl,
          simpleOps
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        console.log('Saved variant:', result.variation);
        // Could show success toast here
      } else {
        throw new Error('Failed to save variant');
      }
    } catch (error) {
      console.error('Error saving variant:', error);
      // Could show error toast here
    } finally {
      setIsSaving(false);
    }
  }, [originalImage, editParams, isSaving]);

  // Revert to original
  const handleRevertToOriginal = useCallback(() => {
    const defaultParams = createDefaultEditParams();
    setEditParams(defaultParams);
    if (historyManager) {
      historyManager.reset(defaultParams);
    }
  }, [historyManager]);

  // Reset all transforms
  const handleResetAll = useCallback(() => {
    handleRevertToOriginal();
  }, [handleRevertToOriginal]);

  // Handle color selection
  const handleColorSelect = useCallback((color: string) => {
    console.log('Selected color:', color);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeTool !== 'transform') return;
      
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const cmdKey = isMac ? e.metaKey : e.ctrlKey;
      
      if (cmdKey && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (cmdKey && e.key === 'z' && e.shiftKey) {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'r') {
        e.preventDefault();
        setEditParams(prev => ({ ...prev, rotateDeg: 0 }));
      } else if (e.key === 'c') {
        e.preventDefault();
        // Cycle aspect ratio - would be implemented
      } else if (e.key === '0') {
        e.preventDefault();
        handleResetAll();
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeTool, handleUndo, handleRedo, handleResetAll]);

  if (!originalImage) {
    return (
      <div className="flex h-screen">
        <div className="flex-1 flex items-center justify-center">
          <p className="text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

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
      {/* Left Sidebar: Tools */}
      <ToolSidebar
        selectedTool={activeTool}
        onToolSelect={setActiveTool}
        projectName="Your Project"
        userName="User"
      />

      {/* Main Canvas Area */}
      <div className="flex flex-1 flex-col">
        {/* Toolbar */}
        <EditorToolbar
          selectedTool={activeTool}
          onSaveAsVariant={handleSaveAsVariant}
          onRevertToOriginal={handleRevertToOriginal}
          hasChanges={hasChanges}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo}
          canRedo={canRedo}
        />

        {/* Image Canvas */}
        {activeTool === 'transform' ? (
          <TransformCanvas
            imageUrl={originalImage.path}
            imageAlt="Image being edited"
            editParams={editParams}
            onEditParamsChange={handleEditParamsChange}
            showCropOverlay={true}
            showGrid={true}
            gridType="rule-of-thirds"
          />
        ) : (
          <EditorCanvas
            imageUrl={originalImage.path}
            imageAlt="Image being edited"
            selectedTool={activeTool}
            threshold={edgeThreshold}
            noiseThreshold={noiseThreshold}
          />
        )}
      </div>

      {/* Right Sidebar: Tool Options */}
      <OptionsPanel
        selectedTool={activeTool}
        threshold={edgeThreshold}
        noiseThreshold={noiseThreshold}
        onThresholdChange={setEdgeThreshold}
        onNoiseThresholdChange={setNoiseThreshold}
        colorPalette={colorPalette}
        onColorSelect={handleColorSelect}
        editParams={editParams}
        onEditParamsChange={handleEditParamsChange}
        imageWidth={originalImage.width}
        imageHeight={originalImage.height}
        onResetAll={handleResetAll}
      />
    </div>
  );
}
