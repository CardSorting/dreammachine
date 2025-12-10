'use client';

import React from 'react';

export interface StatItem {
  label: string;
  value: number | string;
  onClick?: () => void;
  className?: string;
}

interface StatsDisplayProps {
  stats: StatItem[];
  variant?: 'default' | 'compact';
  className?: string;
}

export const StatsDisplay: React.FC<StatsDisplayProps> = ({
  stats,
  variant = 'default',
  className = '',
}) => {
  const valueSize = variant === 'compact' ? 'text-xl' : 'text-2xl';
  const labelSize = variant === 'compact' ? 'text-xs' : 'text-sm';

  return (
    <div className={`flex items-center gap-6 ${className}`}>
      {stats.map((stat, index) => {
        const isClickable = !!stat.onClick;
        const StatWrapper = isClickable ? 'button' : 'div';
        const wrapperProps = isClickable
          ? {
              onClick: stat.onClick,
              className: 'text-center cursor-pointer hover:opacity-80 transition-opacity',
            }
          : { className: 'text-center' };

        return (
          <StatWrapper key={index} {...wrapperProps}>
            <div className={`${valueSize} font-bold text-stone-800 ${stat.className || ''}`}>
              {stat.value}
            </div>
            <div className={`${labelSize} text-stone-600`}>{stat.label}</div>
          </StatWrapper>
        );
      })}
    </div>
  );
};
