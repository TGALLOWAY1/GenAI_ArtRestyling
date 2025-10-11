'use client';

import { useState, useRef, useEffect } from 'react';
import { Presets, Preset } from '@/lib/types';

interface PresetDropdownProps {
  presets: Presets;
  selectedKey: string;
  onSelect: (key: string) => void;
  onEdit: (key: string, newName: string, newDescription: string) => void;
  onDelete: (key: string) => void;
}

export default function PresetDropdown({ 
  presets, 
  selectedKey, 
  onSelect, 
  onEdit, 
  onDelete 
}: PresetDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedPreset = selectedKey ? presets[selectedKey] : null;

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setEditingKey(null);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePresetClick = (key: string) => {
    onSelect(key);
    setIsOpen(false);
  };

  const handleEditClick = (e: React.MouseEvent, key: string) => {
    e.stopPropagation();
    const preset = presets[key];
    setEditingKey(key);
    setEditName(preset.name);
    setEditDescription(preset.description);
  };

  const handleEditSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingKey) {
      onEdit(editingKey, editName, editDescription);
      setEditingKey(null);
    }
  };

  const handleEditCancel = () => {
    setEditingKey(null);
    setEditName('');
    setEditDescription('');
  };

  const handleDeleteClick = (e: React.MouseEvent, key: string) => {
    e.stopPropagation();
    if (window.confirm(`Are you sure you want to delete the preset "${presets[key].name}"?`)) {
      onDelete(key);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Dropdown Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full px-3 py-2 text-left bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
      >
        <div className="flex items-center justify-between">
          <span className="block truncate">
            {selectedPreset ? selectedPreset.name : '-- Select Preset --'}
          </span>
          <svg
            className={`w-5 h-5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </div>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-auto">
          {Object.keys(presets).length === 0 ? (
            <div className="px-3 py-2 text-sm text-gray-500">
              No presets available
            </div>
          ) : (
            Object.entries(presets).map(([key, preset]) => (
              <div key={key} className="relative">
                {editingKey === key ? (
                  // Edit Mode
                  <form onSubmit={handleEditSave} className="p-2 border-b border-gray-100">
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Preset name"
                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                        autoFocus
                      />
                      <input
                        type="text"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Description (optional)"
                        className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                      <div className="flex gap-1">
                        <button
                          type="submit"
                          className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={handleEditCancel}
                          className="px-2 py-1 text-xs bg-gray-500 text-white rounded hover:bg-gray-600"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </form>
                ) : (
                  // Normal Mode
                  <div
                    className={`px-3 py-2 cursor-pointer hover:bg-gray-50 flex items-center justify-between ${
                      selectedKey === key ? 'bg-blue-50' : ''
                    }`}
                    onClick={() => handlePresetClick(key)}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">
                        {preset.name}
                      </div>
                      {preset.description && (
                        <div className="text-xs text-gray-500 truncate">
                          {preset.description}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 ml-2">
                      <button
                        onClick={(e) => handleEditClick(e, key)}
                        className="p-1 text-gray-400 hover:text-gray-600"
                        title="Edit preset"
                      >
                        ✏️
                      </button>
                      <button
                        onClick={(e) => handleDeleteClick(e, key)}
                        className="p-1 text-gray-400 hover:text-red-600"
                        title="Delete preset"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
