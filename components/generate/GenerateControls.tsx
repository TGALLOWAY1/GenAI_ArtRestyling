'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

interface GenerateControlsProps {
  prompt: string;
  onPromptChange: (prompt: string) => void;
  onGenerate: () => void;
  onSave: () => void;
  isGenerating: boolean;
  hasGenerated: boolean;
}

export default function GenerateControls({
  prompt,
  onPromptChange,
  onGenerate,
  onSave,
  isGenerating,
  hasGenerated
}: GenerateControlsProps) {
  const [selectedStyle, setSelectedStyle] = useState<string>('');

  const styleButtons = [
    'Impressionistic',
    'Cyberpunk', 
    'Watercolor',
    'Abstract',
    'Minimalist',
    'Surreal'
  ];

  const handleStyleClick = (style: string) => {
    setSelectedStyle(style);
    // Add style to prompt
    const stylePrompt = `${prompt} in ${style.toLowerCase()} style`.trim();
    onPromptChange(stylePrompt);
  };

  return (
    <div className="bg-gray-800 dark:bg-gray-800 p-6 rounded-xl">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Prompt Input */}
        <div>
          <label className="block text-white text-base font-medium mb-2">
            Prompt
          </label>
          <textarea
            className="w-full min-h-36 resize-none rounded-lg text-white bg-gray-700 dark:bg-gray-700 p-4 border-none focus:ring-2 focus:ring-primary placeholder:text-gray-400"
            placeholder="Describe the transformation you want to see... e.g., 'A vibrant cyberpunk city street at night'"
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            disabled={isGenerating}
          />
        </div>

        {/* Style Buttons and Actions */}
        <div>
          <h3 className="text-white text-base font-medium mb-2">
            Quick Styles
          </h3>
          <div className="flex flex-wrap gap-3 mb-6">
            {styleButtons.map((style) => (
              <button
                key={style}
                className={`h-8 px-4 rounded-lg text-sm font-medium transition-colors ${
                  selectedStyle === style
                    ? 'bg-primary text-white'
                    : 'bg-gray-700 dark:bg-gray-700 text-white hover:bg-primary/50'
                }`}
                onClick={() => handleStyleClick(style)}
                disabled={isGenerating}
              >
                {style}
              </button>
            ))}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-4">
            <Button
              onClick={onGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="flex-1 h-12 px-6 bg-primary text-white text-base font-bold rounded-lg flex items-center justify-center gap-2 hover:bg-primary/90"
            >
              <span className="material-symbols-outlined">auto_awesome</span>
              <span>{isGenerating ? 'Generating...' : 'Generate'}</span>
            </Button>
            
            <Button
              onClick={onSave}
              disabled={!hasGenerated || isGenerating}
              className="flex-1 h-12 px-6 bg-gray-700 dark:bg-gray-700 text-white text-base font-bold rounded-lg flex items-center justify-center gap-2 hover:bg-gray-600 dark:hover:bg-gray-600"
            >
              <span className="material-symbols-outlined">save</span>
              <span>Save to Gallery</span>
            </Button>
          </div>

          <p className="text-gray-400 dark:text-gray-400 text-xs mt-4 text-center">
            Tip: Use descriptive language and mention specific artists or styles for better results.
          </p>
        </div>
      </div>
    </div>
  );
}
