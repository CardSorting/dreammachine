'use client';

import React from 'react';

export type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

interface AvatarProps {
  src?: string | null;
  alt?: string;
  size?: AvatarSize;
  className?: string;
  fallbackInitial?: string;
  borderColor?: string;
  borderWidth?: number;
}

const sizeClasses: Record<AvatarSize, { container: string; text: string }> = {
  sm: { container: 'w-6 h-6', text: 'text-xs' },
  md: { container: 'w-8 h-8', text: 'text-sm' },
  lg: { container: 'w-12 h-12', text: 'text-base' },
  xl: { container: 'w-24 h-24', text: 'text-3xl' },
};

const borderWidthClasses: Record<number, string> = {
  0: '',
  1: 'border',
  2: 'border-2',
  4: 'border-4',
  8: 'border-8',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt = 'Avatar',
  size = 'md',
  className = '',
  fallbackInitial,
  borderColor = 'border-indigo-100',
  borderWidth = 0,
}) => {
  const sizeConfig = sizeClasses[size];
  const borderClass = borderWidth > 0 
    ? `${borderWidthClasses[borderWidth] || 'border'} ${borderColor}` 
    : '';
  const initial = fallbackInitial?.charAt(0).toUpperCase() || '?';

  if (src) {
    return (
      <img
        src={src}
        alt={alt}
        className={`${sizeConfig.container} rounded-full ${borderClass} ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeConfig.container} rounded-full bg-indigo-500 ${borderClass} flex items-center justify-center ${className}`}
    >
      <span className={`${sizeConfig.text} text-white font-bold`}>
        {initial}
      </span>
    </div>
  );
};
