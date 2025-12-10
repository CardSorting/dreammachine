'use client';

import React from 'react';

interface SectionHeaderProps {
  title: string;
  subtitle: string;
  description?: string;
  className?: string;
  variant?: 'default' | 'light';
}

/**
 * Reusable section header component for landing page sections
 * Consolidates the common header pattern used across Features, How It Works, and Pricing sections
 */
export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  description,
  className = '',
  variant = 'default',
}) => {
  const titleColor = variant === 'light' ? 'text-white' : 'text-stone-900';
  const subtitleColor = variant === 'light' ? 'text-indigo-100' : 'text-stone-600';
  const descriptionColor = variant === 'light' ? 'text-indigo-200' : 'text-stone-500';

  return (
    <div className={`text-center mb-16 ${className}`}>
      <h2 className={`text-3xl md:text-5xl font-serif font-bold ${titleColor} mb-4`}>
        {title}
      </h2>
      <p className={`text-xl ${subtitleColor} max-w-2xl mx-auto`}>
        {subtitle}
      </p>
      {description && (
        <p className={`text-base ${descriptionColor} max-w-xl mx-auto mt-4`}>
          {description}
        </p>
      )}
    </div>
  );
};

