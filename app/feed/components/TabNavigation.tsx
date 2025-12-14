/**
 * Tab Navigation Component
 * 
 * Separated UI component for feed tab navigation.
 */

import React from 'react';
import type { FeedTab } from '../types';

// =============================================================================
// Component Props
// =============================================================================

export interface TabNavigationProps {
  activeTab: FeedTab;
  onTabChange: (tab: FeedTab) => void;
}

// =============================================================================
// Component Implementation
// =============================================================================

export const TabNavigation: React.FC<TabNavigationProps> = ({
  activeTab,
  onTabChange,
}) => {
  const tabs: { id: FeedTab; label: string }[] = [
    { id: 'foryou', label: 'For You' },
    { id: 'following', label: 'Following' },
    { id: 'trending', label: 'Trending' },
  ];

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-black/80 backdrop-blur-sm border-b border-stone-800">
      <div className="max-w-2xl mx-auto flex items-center justify-around px-4">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => onTabChange(tab.id)}
            className={`
              py-4 px-6 text-sm font-semibold transition-colors relative
              ${activeTab === tab.id
                ? 'text-white'
                : 'text-stone-400 hover:text-stone-300'
              }
            `}
          >
            {tab.label}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
};
