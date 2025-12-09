'use client';

import React from 'react';

interface SectionWrapperProps {
  children: React.ReactNode;
  id?: string;
  variant?: 'default' | 'white' | 'stone' | 'gradient';
  className?: string;
  containerClassName?: string;
}

/**
 * Reusable section wrapper component
 * Consolidates repeated section patterns: padding, container, backgrounds
 * Follows DRY principles by centralizing common section styling
 */
export const SectionWrapper: React.FC<SectionWrapperProps> = ({
  children,
  id,
  variant = 'default',
  className = '',
  containerClassName = '',
}) => {
  const baseClasses = 'py-20 md:py-32 px-4';
  
  const variantClasses = {
    default: 'bg-stone-50',
    white: 'bg-white',
    stone: 'bg-stone-50',
    gradient: 'bg-gradient-to-br from-indigo-600 to-indigo-800',
  };

  const containerClasses = 'max-w-7xl mx-auto';

  return (
    <section
      id={id}
      className={`${baseClasses} ${variantClasses[variant]} ${className}`}
    >
      <div className={`${containerClasses} ${containerClassName}`}>
        {children}
      </div>
    </section>
  );
};

