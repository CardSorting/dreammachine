/**
 * Text input component for story text entry
 */

import React from 'react';
import { TAB_CONFIG, INPUT_TABS } from '../constants';

interface TextInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export const TextInput: React.FC<TextInputProps> = React.memo(({
  value,
  onChange,
  disabled = false,
}) => {
  const config = TAB_CONFIG[INPUT_TABS.TEXT];

  return (
    <textarea
      className="w-full h-48 p-4 rounded-xl bg-stone-50 border-2 border-stone-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all resize-none outline-none text-stone-700 placeholder-stone-400"
      placeholder={config.placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      aria-label={config.title}
    />
  );
});

TextInput.displayName = 'TextInput';
