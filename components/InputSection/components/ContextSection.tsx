/**
 * Context input section component
 * Collapsible section for optional character and setting context
 */

import React from 'react';
import { CONTEXT_SECTION } from '../constants';

interface ContextSectionProps {
  value: string;
  onChange: (value: string) => void;
  isExpanded: boolean;
  onToggle: () => void;
}

export const ContextSection: React.FC<ContextSectionProps> = React.memo(({
  value,
  onChange,
  isExpanded,
  onToggle,
}) => {
  return (
    <div className="bg-stone-50 p-4 rounded-xl border border-stone-200">
      <button
        type="button"
        onClick={onToggle}
        className="flex items-center justify-between w-full text-left text-sm font-medium text-stone-600 hover:text-indigo-600 transition-colors"
        aria-expanded={isExpanded}
        aria-controls="context-textarea"
      >
        <span className="flex items-center gap-2">
          <svg
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
          {CONTEXT_SECTION.label}
        </span>
        <svg
          className={`w-4 h-4 transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M19 9l-7 7-7-7"
          />
        </svg>
      </button>

      {isExpanded && (
        <div className="mt-3 animate-fade-in">
          <textarea
            id="context-textarea"
            className="w-full h-24 p-3 rounded-lg bg-white border border-stone-300 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-200 transition-all resize-none outline-none text-sm text-stone-700 placeholder-stone-400"
            placeholder={CONTEXT_SECTION.placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            aria-label={CONTEXT_SECTION.label}
          />
          <p className="text-xs text-stone-500 mt-2">{CONTEXT_SECTION.description}</p>
        </div>
      )}
    </div>
  );
});

ContextSection.displayName = 'ContextSection';
