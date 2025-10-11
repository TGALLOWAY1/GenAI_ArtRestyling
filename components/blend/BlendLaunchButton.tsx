'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ImagePicker from '@/components/blend/ImagePicker';

interface BlendLaunchButtonProps {
  sourceId: string;
  className?: string;
  children?: React.ReactNode;
}

export default function BlendLaunchButton({ 
  sourceId, 
  className = "btn btn-primary w-full",
  children = "🔀 Blend with Another Image"
}: BlendLaunchButtonProps) {
  const [showImagePicker, setShowImagePicker] = useState(false);
  const router = useRouter();

  const handleImageSelect = (pickedId: string) => {
    setShowImagePicker(false);
    router.push(`/lab?mode=blend&a=${encodeURIComponent(sourceId)}&b=${encodeURIComponent(pickedId)}`);
  };

  return (
    <>
      <button 
        className={className}
        onClick={() => setShowImagePicker(true)}
      >
        {children}
      </button>
      
      {showImagePicker && (
        <ImagePicker
          onSelect={handleImageSelect}
          onClose={() => setShowImagePicker(false)}
          excludeId={sourceId}
        />
      )}
    </>
  );
}
