'use client';

import { Button } from '@/components/ui/button';

interface EditorToolbarProps {
  onSave?: () => void;
  onDownload?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  // Transform mode props
  selectedTool?: string;
  onSaveAsVariant?: () => void;
  onRevertToOriginal?: () => void;
  hasChanges?: boolean;
}

export default function EditorToolbar({
  onSave,
  onDownload,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  selectedTool = 'transform',
  onSaveAsVariant,
  onRevertToOriginal,
  hasChanges = false
}: EditorToolbarProps) {
  return (
    <div className="flex justify-between items-center gap-2 px-4 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800">
      <div className="flex gap-2">
        {/* Transform mode buttons */}
        {selectedTool === 'transform' ? (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={onSaveAsVariant}
              disabled={!hasChanges}
              className="p-2 text-gray-600 dark:text-white rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined">save_as</span>
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={onRevertToOriginal}
              disabled={!hasChanges}
              className="p-2 text-gray-600 dark:text-white rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined">restore</span>
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              onClick={onSave}
              className="p-2 text-gray-600 dark:text-white rounded-md hover:bg-gray-200 dark:hover:bg-gray-700"
            >
              <span className="material-symbols-outlined">save</span>
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={onDownload}
              className="p-2 text-gray-600 dark:text-white rounded-md hover:bg-gray-200 dark:hover:bg-gray-700"
            >
              <span className="material-symbols-outlined">download</span>
            </Button>
          </>
        )}
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onUndo}
          disabled={!canUndo}
          className="p-2 text-gray-600 dark:text-white rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined">undo</span>
        </Button>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onRedo}
          disabled={!canRedo}
          className="p-2 text-gray-600 dark:text-white rounded-md hover:bg-gray-200 dark:hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className="material-symbols-outlined">redo</span>
        </Button>
      </div>
      
      {/* Keyboard shortcuts hint */}
      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
        <span className="material-symbols-outlined text-sm">keyboard</span>
        <span>Cmd+Z • R • C • 0</span>
      </div>
    </div>
  );
}
