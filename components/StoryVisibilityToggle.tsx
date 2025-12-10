'use client';

import React, { useState } from 'react';
import { toggleStoryVisibilityAction } from '@/app/actions/stories';

interface StoryVisibilityToggleProps {
  storyId: string;
  isPublic: boolean;
  onToggle?: (newValue: boolean) => void;
}

export const StoryVisibilityToggle: React.FC<StoryVisibilityToggleProps> = ({
  storyId,
  isPublic,
  onToggle,
}) => {
  const [isToggling, setIsToggling] = useState(false);
  const [currentValue, setCurrentValue] = useState(isPublic);

  const handleToggle = async () => {
    if (isToggling) return;

    const newValue = !currentValue;
    setIsToggling(true);

    try {
      const { error } = await toggleStoryVisibilityAction(storyId, newValue);
      if (error) {
        alert(`Failed to update visibility: ${error}`);
      } else {
        setCurrentValue(newValue);
        onToggle?.(newValue);
      }
    } catch (err: any) {
      alert(`Failed to update visibility: ${err.message}`);
    } finally {
      setIsToggling(false);
    }
  };

  return (
    <div className="flex items-center gap-3">
      <span className="text-sm text-stone-600">
        {currentValue ? 'Public' : 'Private'}
      </span>
      <button
        onClick={handleToggle}
        disabled={isToggling}
        className={`
          relative inline-flex h-6 w-11 items-center rounded-full transition-colors
          ${currentValue ? 'bg-indigo-600' : 'bg-stone-300'}
          ${isToggling ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
        `}
        role="switch"
        aria-checked={currentValue}
        aria-label={currentValue ? 'Make private' : 'Make public'}
      >
        <span
          className={`
            inline-block h-4 w-4 transform rounded-full bg-white transition-transform
            ${currentValue ? 'translate-x-6' : 'translate-x-1'}
          `}
        />
      </button>
      {isToggling && (
        <span className="text-xs text-stone-500">Updating...</span>
      )}
    </div>
  );
};

