'use client';

import React from 'react';

interface SectionHeaderProps {
  title: string;
  subtitle: string;
  description?: string;
  className?: string;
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
}) => {
  return (
    <div className={`text-center mb-16 ${className}`}>
      <h2 className="text-3xl md:text-5xl font-serif font-bold text-stone-900 mb-4">
        {title}
      </h2>
      <p className="text-xl text-stone-600 max-w-2xl mx-auto">
        {subtitle}
      </p>
      {description && (
        <p className="text-base text-stone-500 max-w-xl mx-auto mt-4">
          {description}
        </p>
      )}
    </div>
  );
};

