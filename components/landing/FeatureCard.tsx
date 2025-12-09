'use client';

import React from 'react';

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  className?: string;
}

/**
 * Reusable feature card component
 * Consolidates feature item styling and structure
 * Used in FeaturesSection to eliminate duplicate code
 */
export const FeatureCard: React.FC<FeatureCardProps> = ({
  icon,
  title,
  description,
  className = '',
}) => {
  return (
    <div
      className={`p-6 rounded-2xl bg-stone-50 border border-stone-200 hover:border-indigo-300 hover:shadow-lg transition-all duration-300 ${className}`}
    >
      <div className="w-14 h-14 bg-indigo-100 rounded-xl flex items-center justify-center text-indigo-600 mb-4">
        {icon}
      </div>
      <h3 className="text-xl font-serif font-semibold text-stone-900 mb-2">
        {title}
      </h3>
      <p className="text-stone-600 leading-relaxed">{description}</p>
    </div>
  );
};

