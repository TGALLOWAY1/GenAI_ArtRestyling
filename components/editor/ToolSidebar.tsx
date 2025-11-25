'use client';

import { useState } from 'react';

interface ToolSidebarProps {
  selectedTool?: string;
  onToolSelect?: (tool: string) => void;
  projectName?: string;
  userName?: string;
  userAvatar?: string;
}

export default function ToolSidebar({
  selectedTool = 'transform',
  onToolSelect,
  projectName = 'Your Project',
  userName = 'User',
  userAvatar = 'https://lh3.googleusercontent.com/aida-public/AB6AXuAfwZ2Yq1kVPfAekskAUh9quafqtTl70V6tjlVAj8oE1a0My_6UQwqjnI1Lvpa_OMYRDbqfApgI9MSQLzOsKyb5uGysV0EnN_M5KbNxV1YWpTDAHlzk5nPU4N3S6JlGkknMPVC1DYwP5x0Kwz-EnoJ9orQ3_E4kkRiZ6Kr0bf0lKx6SLOP8JYZqW28ZAkq9ermkVYW35xlTbv7jNlZX3SgQ58X82F1fI2k0j9wIbGL1fWGxaFYwyCChmnL8a8rGKVeXJulGZ-taB5E'
}: ToolSidebarProps) {
  const tools = [
    { id: 'transform', name: 'Transform', icon: 'tune' },
    { id: 'edge-detection', name: 'Edge Detection', icon: 'auto_awesome_motion' },
    { id: 'color-palette', name: 'Color Palette', icon: 'palette' }
  ];

  return (
    <div className="flex h-full min-h-0 flex-col justify-between bg-[#f6f6f8] dark:bg-[#1a1a2e] p-4 border-r border-gray-200 dark:border-gray-700">
      <div className="flex flex-col gap-4">
        {/* User Info */}
        <div className="flex gap-3 items-center">
          <div 
            className="bg-center bg-no-repeat aspect-square bg-cover rounded-full size-10" 
            style={{ backgroundImage: `url("${userAvatar}")` }}
          />
          <div className="flex flex-col">
            <h1 className="text-gray-800 dark:text-white text-base font-medium leading-normal">
              {projectName}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-sm font-normal leading-normal">
              {userName}
            </p>
          </div>
        </div>

        {/* Tools List */}
        <div className="flex flex-col gap-2">
          {tools.map((tool) => (
            <button
              key={tool.id}
              onClick={() => onToolSelect?.(tool.id)}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
                selectedTool === tool.id
                  ? 'bg-primary/20 dark:bg-primary/30'
                  : 'hover:bg-gray-200 dark:hover:bg-[#292938]'
              }`}
            >
              <span 
                className={`material-symbols-outlined ${
                  selectedTool === tool.id
                    ? 'text-primary dark:text-primary-dark'
                    : 'text-gray-700 dark:text-white'
                }`}
              >
                {tool.icon}
              </span>
              <p 
                className={`text-sm font-medium leading-normal ${
                  selectedTool === tool.id
                    ? 'text-primary dark:text-primary-dark'
                    : 'text-gray-800 dark:text-white'
                }`}
              >
                {tool.name}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
