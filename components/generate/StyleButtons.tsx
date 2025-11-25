'use client';

interface StyleButtonsProps {
  selectedStyle: string;
  onStyleSelect: (style: string) => void;
  disabled?: boolean;
}

export default function StyleButtons({ 
  selectedStyle, 
  onStyleSelect, 
  disabled = false 
}: StyleButtonsProps) {
  const styles = [
    'Impressionistic',
    'Cyberpunk', 
    'Watercolor',
    'Abstract',
    'Minimalist',
    'Surreal'
  ];

  return (
    <div className="flex flex-wrap gap-3">
      {styles.map((style) => (
        <button
          key={style}
          className={`h-8 px-4 rounded-lg text-sm font-medium transition-colors ${
            selectedStyle === style
              ? 'bg-primary text-white'
              : 'bg-gray-700 dark:bg-gray-700 text-white hover:bg-primary/50'
          }`}
          onClick={() => onStyleSelect(style)}
          disabled={disabled}
        >
          {style}
        </button>
      ))}
    </div>
  );
}
