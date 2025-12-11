/**
 * Reusable tab button component
 * Follows single responsibility principle
 */

import React from 'react';
import type { InputTab } from '../constants';
import { INPUT_TABS, TAB_CONFIG } from '../constants';

interface TabButtonProps {
  tab: InputTab;
  activeTab: InputTab;
  onClick: (tab: InputTab) => void;
}

export const TabButton: React.FC<TabButtonProps> = React.memo(({ tab, activeTab, onClick }) => {
  const isActive = activeTab === tab;
  const config = TAB_CONFIG[tab];

  return (
    <button
      type="button"
      onClick={() => onClick(tab)}
      className={`pb-3 text-lg font-serif font-semibold transition-colors ${
        isActive
          ? 'text-indigo-600 border-b-2 border-indigo-600'
          : 'text-stone-400 hover:text-stone-600'
      }`}
      aria-pressed={isActive}
      aria-label={config.label}
    >
      {config.label}
    </button>
  );
});

TabButton.displayName = 'TabButton';
