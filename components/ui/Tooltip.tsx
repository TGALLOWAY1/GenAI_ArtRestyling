'use client';

import React, { useId } from 'react';

interface TooltipProps {
  children: React.ReactElement;
  text: string;
  label?: string;
  kbd?: string;
}

export function Tooltip({ children, text, label, kbd }: TooltipProps) {
  const id = useId();
  
  return (
    <div className="relative inline-block">
      {React.cloneElement(children, {
        'aria-describedby': id,
        title: text,
        className: `${children.props.className || ''} group`,
      })}
      <div
        id={id}
        role="tooltip"
        className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-2 py-1 text-xs text-white bg-black rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none whitespace-nowrap z-50"
      >
        <span>
          {label ?? ''}{label && text ? ': ' : ''}{text}
        </span>
        {kbd && (
          <kbd className="ml-2 text-[10px] border border-white/30 rounded px-1">
            {kbd}
          </kbd>
        )}
      </div>
    </div>
  );
}
