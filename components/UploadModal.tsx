'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Button } from '@/components/ui/button';
// import { useUploadQueue } from '@/hooks/useUploadQueue';

type UploadModalProps = {
  isOpen: boolean;
  onClose: () => void; // disabled while in-flight
  onRecord: (record: any) => void; // insert into gallery
};

export default function UploadModal({ isOpen, onClose, onRecord }: UploadModalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [seriesMode, setSeriesMode] = useState<'all' | 'per-file'>('all');
  const [seriesAll, setSeriesAll] = useState<string>('');
  const [autoNumber, setAutoNumber] = useState<boolean>(true);
  const [seriesOptions, setSeriesOptions] = useState<string[]>([]);
  const [loadingSeries, setLoadingSeries] = useState(false);

  // Simple upload state management
  const [uploadQueue, setUploadQueue] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadedItems, setUploadedItems] = useState<any[]>([]);
  const [showConfirmation, setShowConfirmation] = useState(false);
  
  const addFiles = useCallback((files: File[]) => {
    const newItems = files.map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      file,
      name: file.name,
      size: file.size,
      type: file.type,
      status: 'pending' as const,
      progress: 0,
      series: seriesMode === 'all' ? seriesAll : null,
      previewUrl: URL.createObjectURL(file) // Add preview URL
    }));
    setUploadQueue(prev => [...prev, ...newItems]);
  }, [seriesMode, seriesAll]);
  
  const remove = useCallback((id: string) => {
    setUploadQueue(prev => prev.filter(item => item.id !== id));
  }, []);
  
  const cancel = useCallback(() => {
    setUploading(false);
  }, []);
  
  const startAll = useCallback(async () => {
    setUploading(true);
    const newUploadedItems: any[] = [];
    
    // For bulk uploads with auto-numbering, pre-calculate all series names
    const itemsToUpload = uploadQueue.filter(item => item.status === 'pending' || item.status === 'error');
    const itemsWithSeries = itemsToUpload.filter(item => item.series);
    
    let seriesNumberMap = new Map<string, number>();
    
    if (autoNumber && seriesMode === 'all' && seriesAll.trim()) {
      // Get the starting number for this series
      try {
        const response = await fetch('/api/series/next-number', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            baseName: seriesAll.trim(),
            count: itemsWithSeries.length 
          })
        });
        
        if (response.ok) {
          const result = await response.json();
          // Map the sequential numbers to actual item IDs
          const tempMap = new Map(result.numberMap);
          let index = 0;
          for (const item of itemsWithSeries) {
            if (tempMap.has(`item_${index}`)) {
              seriesNumberMap.set(item.id, tempMap.get(`item_${index}`)!);
              index++;
            }
          }
        }
      } catch (error) {
        console.warn('Failed to get series numbers, falling back to individual numbering:', error);
      }
    }
    
    for (const item of uploadQueue) {
      if (item.status === 'pending' || item.status === 'error') {
        try {
          setUploadQueue(prev => prev.map(i => 
            i.id === item.id ? { ...i, status: 'uploading', progress: 0 } : i
          ));
          
          const formData = new FormData();
          formData.append('file', item.file);
          
          if (item.series) {
            // Use pre-calculated series name if available, otherwise let the server handle it
            const seriesName = seriesNumberMap.has(item.id) 
              ? `${seriesAll.trim()} ${seriesNumberMap.get(item.id)}`
              : item.series;
            
            formData.append('series_tags', seriesName);
            formData.append('auto_number', 'false'); // Don't auto-number since we're providing the exact name
          }
          
          const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData,
          });
          
          const result = await response.json();
          
          if (result.ok) {
            setUploadQueue(prev => prev.map(i => 
              i.id === item.id ? { ...i, status: 'done', progress: 100 } : i
            ));
            newUploadedItems.push(result.record);
          } else {
            setUploadQueue(prev => prev.map(i => 
              i.id === item.id ? { ...i, status: 'error', server: result } : i
            ));
          }
        } catch (error) {
          setUploadQueue(prev => prev.map(i => 
            i.id === item.id ? { ...i, status: 'error', server: { error: error.message } } : i
          ));
        }
      }
    }
    
    setUploading(false);
    
    // Show confirmation if any items were successfully uploaded
    if (newUploadedItems.length > 0) {
      setUploadedItems(newUploadedItems);
      setShowConfirmation(true);
    }
  }, [uploadQueue, autoNumber, seriesMode, seriesAll]);
  
  const hasInFlight = uploading;
  
  const clearDone = useCallback(() => {
    setUploadQueue(prev => prev.filter(item => item.status !== 'done'));
  }, []);
  
  const forceUpload = useCallback(async (itemId: string) => {
    const item = uploadQueue.find(i => i.id === itemId);
    if (!item) return;
    
    setUploading(true);
    
    try {
      setUploadQueue(prev => prev.map(i => 
        i.id === itemId ? { ...i, status: 'uploading', progress: 0, forceUpload: true } : i
      ));
      
      const formData = new FormData();
      formData.append('file', item.file);
      if (item.series) {
        formData.append('series_tags', item.series);
        formData.append('auto_number', autoNumber.toString());
      }
      
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      
      const result = await response.json();
      
      if (result.ok) {
        setUploadQueue(prev => prev.map(i => 
          i.id === itemId ? { ...i, status: 'done', progress: 100 } : i
        ));
        // Don't immediately add to gallery - wait for confirmation
      } else {
        setUploadQueue(prev => prev.map(i => 
          i.id === itemId ? { ...i, status: 'error', server: result } : i
        ));
      }
    } catch (error) {
      setUploadQueue(prev => prev.map(i => 
        i.id === itemId ? { ...i, status: 'error', server: { error: error.message } } : i
      ));
    }
    
    setUploading(false);
  }, [uploadQueue]);

  const confirmAddToGallery = useCallback(() => {
    // Add all uploaded items to gallery
    uploadedItems.forEach(record => onRecord(record));
    setShowConfirmation(false);
    setUploadedItems([]);
    // Clear completed items from queue
    setUploadQueue(prev => prev.filter(item => item.status !== 'done'));
  }, [uploadedItems, onRecord]);

  const cancelAddToGallery = useCallback(() => {
    setShowConfirmation(false);
    setUploadedItems([]);
    // Clear completed items from queue
    setUploadQueue(prev => prev.filter(item => item.status !== 'done'));
  }, []);
  
  const setItemSeries = useCallback((id: string, series: string | null) => {
    setUploadQueue(prev => prev.map(item => 
      item.id === id ? { ...item, series } : item
    ));
  }, []);
  
  const setAllSeries = useCallback((series: string | null) => {
    setUploadQueue(prev => prev.map(item => ({ ...item, series })));
  }, []);
  
  const items = uploadQueue;

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (!acceptedFiles?.length) return;
    addFiles(acceptedFiles);
  }, [addFiles]);

  const { getRootProps, getInputProps, open } = useDropzone({
    noClick: true,
    noKeyboard: true,
    multiple: true,
    onDrop,
    accept: {
      'image/heic': ['.heic'],
      'image/heif': ['.heif'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp']
    },
    maxFiles: 50,
    maxSize: 40 * 1024 * 1024,
    onDragEnter: () => setDragActive(true),
    onDragLeave: () => setDragActive(false)
  });

  // Load series suggestions once when modal opens
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoadingSeries(true);
        const res = await fetch('/api/series');
        if (!res.ok) return;
        const data = await res.json();
        const names: string[] = Array.isArray(data?.series_tags)
          ? data.series_tags.map((s: any) => s?.name).filter((n: any) => typeof n === 'string')
          : [];
        if (active) setSeriesOptions(names);
      } catch {}
      finally {
        if (active) setLoadingSeries(false);
      }
    };
    if (isOpen) load();
    return () => { active = false; };
  }, [isOpen]);

  // Apply the global series to all current queued items when in "all" mode
  useEffect(() => {
    if (seriesMode === 'all') {
      const value = seriesAll.trim().length ? seriesAll.trim() : null;
      setAllSeries(value);
    }
  }, [seriesMode, seriesAll]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && !hasInFlight) onClose();
    }
    if (isOpen) window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, hasInFlight, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const first = containerRef.current?.querySelector<HTMLButtonElement>('button[data-primary]');
    first?.focus();
  }, [isOpen]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setShowConfirmation(false);
      setUploadedItems([]);
      // Clean up object URLs to prevent memory leaks
      uploadQueue.forEach(item => {
        if (item.previewUrl) {
          URL.revokeObjectURL(item.previewUrl);
        }
      });
      setUploadQueue([]);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const canClose = !hasInFlight;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" aria-hidden="true" />
      <div
        className="relative bg-white rounded-lg shadow-xl w-full max-w-3xl mx-4 outline-none"
        role="dialog"
        aria-modal="true"
        ref={containerRef}
      >
        <div className="p-6">
          {/* Series assignment controls */}
          <div className="mb-4">
            <div className="flex items-center gap-4 mb-2">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="series-mode"
                  className="accent-blue-600"
                  checked={seriesMode === 'all'}
                  onChange={() => setSeriesMode('all')}
                />
                One series for all
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="radio"
                  name="series-mode"
                  className="accent-blue-600"
                  checked={seriesMode === 'per-file'}
                  onChange={() => setSeriesMode('per-file')}
                />
                Per-file series
              </label>
            </div>
            {seriesMode === 'all' && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    list="series-suggestions"
                    value={seriesAll}
                    onChange={(e) => setSeriesAll(e.target.value)}
                    placeholder={loadingSeries ? 'Loading series…' : 'Series (optional)'}
                    className="w-full border rounded px-3 py-2 text-sm"
                  />
                  <datalist id="series-suggestions">
                    {seriesOptions.map(name => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                {seriesAll.trim() && (
                  <label className="flex items-center gap-2 text-sm text-gray-600">
                    <input
                      type="checkbox"
                      checked={autoNumber}
                      onChange={(e) => setAutoNumber(e.target.checked)}
                      className="accent-blue-600"
                    />
                    Auto-number series (e.g., "Coral 1", "Coral 2", etc.)
                  </label>
                )}
              </div>
            )}
          </div>
          <div
            {...getRootProps()}
            aria-dropeffect="copy"
            className={`border-2 border-dashed rounded-md p-10 flex flex-col items-center justify-center text-center transition-colors ${dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50'}`}
          >
            <input {...getInputProps()} />
            <div className="text-4xl mb-3">⬆️</div>
            <div className="text-lg font-medium">Drop images here</div>
            <div className="text-sm text-gray-600 mt-1">HEIC, JPG, PNG, WebP (up to 40 MB each)</div>
            <div className="mt-4">
              <Button onClick={open} aria-label="Choose files" data-primary>
                Choose files
              </Button>
            </div>
          </div>

          {/* Queue list */}
          <div className="mt-6 space-y-3 max-h-80 overflow-y-auto">
            {items.map(item => (
              <div key={item.id} className="flex items-center gap-3 p-3 border rounded-lg bg-white dark:bg-gray-800">
                <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-lg overflow-hidden flex items-center justify-center">
                  {item.previewUrl ? (
                    <img src={item.previewUrl} alt={item.name} className="object-cover w-full h-full" />
                  ) : (
                    <span className="text-xs text-gray-400">no preview</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="truncate font-medium text-gray-900 dark:text-white" title={item.name}>{item.name}</div>
                    <span className="text-xs px-2 py-0.5 rounded bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300">{(item.size / (1024 * 1024)).toFixed(1)} MB</span>
                  </div>
                  <div className="mt-1 h-2 bg-gray-200 dark:bg-gray-600 rounded">
                    <div className="h-2 bg-primary rounded" style={{ width: `${item.progress}%` }} />
                  </div>
                  <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">
                    {item.status === 'pending' && 'Ready to upload'}
                    {item.status === 'duplicate' && (item.forceUpload ? 'Duplicate (forced)' : 'Duplicate (skipped)')}
                    {item.status === 'uploading' && `Uploading (${item.progress}%)`}
                    {item.status === 'processing' && 'Processing'}
                    {item.status === 'done' && 'Done'}
                    {item.status === 'error' && `Error: ${item.server?.error || 'Upload failed'}`}
                    {item.status === 'canceled' && 'Canceled'}
                  </div>
                  {seriesMode === 'per-file' && (
                    <div className="mt-2">
                      <input
                        list="series-suggestions"
                        value={item.series ?? ''}
                        onChange={(e) => setItemSeries(item.id, e.target.value.trim().length ? e.target.value : null)}
                        placeholder="Series (optional)"
                        className="w-full border rounded px-3 py-1.5 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-white"
                      />
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {item.status === 'duplicate' && !item.forceUpload && (
                    <Button size="sm" onClick={() => forceUpload(item.id)} aria-label="Force upload duplicate">
                      Upload anyway
                    </Button>
                  )}
                  {item.status === 'uploading' ? (
                    <Button size="sm" variant="secondary" onClick={() => cancel(item.id)} aria-label="Cancel upload">
                      Cancel
                    </Button>
                  ) : item.status === 'pending' || item.status === 'error' || item.status === 'duplicate' ? (
                    <Button size="sm" variant="secondary" onClick={() => remove(item.id)} aria-label="Remove from queue">
                      Remove
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t bg-gray-50 flex items-center justify-between rounded-b-lg">
          <div className="flex items-center gap-2">
            <Button onClick={open} aria-label="Add more files">Add more files</Button>
            <Button onClick={startAll} aria-label="Start upload" variant="primary">Start upload</Button>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={clearDone} aria-label="Clear finished" variant="secondary">Clear finished</Button>
            <Button onClick={onClose} aria-label="Close modal" disabled={!canClose}>Close</Button>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      {showConfirmation && (
        <div className="fixed inset-0 z-60 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60" aria-hidden="true" />
          <div className="relative bg-white rounded-lg shadow-xl w-full max-w-md mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">Upload Complete</h3>
            <p className="text-gray-600 mb-6">
              {uploadedItems.length} image{uploadedItems.length !== 1 ? 's' : ''} uploaded successfully. 
              Add {uploadedItems.length !== 1 ? 'them' : 'it'} to your gallery?
            </p>
            <div className="flex gap-3 justify-end">
              <Button 
                onClick={cancelAddToGallery}
                variant="secondary"
              >
                Cancel
              </Button>
              <Button 
                onClick={confirmAddToGallery}
                variant="primary"
              >
                Add to Gallery
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


