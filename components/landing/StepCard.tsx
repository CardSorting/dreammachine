'use client';

import React from 'react';

interface StepCardProps {
  number: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  showConnector?: boolean;
  className?: string;
}

/**
 * Reusable step card component for HowItWorksSection
 * Consolidates step card styling, number badge, and connector logic
 * Eliminates duplicate code in HowItWorksSection
 */
export const StepCard: React.FC<StepCardProps> = ({
  number,
  title,
  description,
  icon,
  showConnector = false,
  className = '',
}) => {
  return (
    <div className={`relative ${className}`}>
      {/* Connector line (hidden on mobile, shown on desktop) */}
      {showConnector && (
        <div className="hidden md:block absolute top-16 left-full w-full h-0.5 bg-indigo-200 transform translate-x-[-50%] z-0">
          <div className="absolute right-0 top-1/2 transform -translate-y-1/2 w-3 h-3 bg-indigo-600 rounded-full"></div>
        </div>
      )}

      <div className="relative bg-white rounded-2xl p-8 shadow-lg border border-stone-200 text-center">
        {/* Number badge */}
        <div className="absolute -top-6 left-1/2 transform -translate-x-1/2 w-12 h-12 bg-indigo-600 text-white rounded-full flex items-center justify-center font-serif font-bold text-xl shadow-lg">
          {number}
        </div>

        {/* Icon */}
        <div className="mt-4 mb-6 flex justify-center">
          <div className="w-20 h-20 bg-indigo-100 rounded-2xl flex items-center justify-center text-indigo-600">
            {icon}
          </div>
        </div>

        {/* Content */}
        <h3 className="text-2xl font-serif font-bold text-stone-900 mb-3">
          {title}
        </h3>
        <p className="text-stone-600 leading-relaxed">{description}</p>
      </div>
    </div>
  );
};

