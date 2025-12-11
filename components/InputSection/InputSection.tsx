/**
 * InputSection Component
 * 
 * Main form component for story generation input
 * Follows best practices:
 * - Separation of concerns (hooks, sub-components, utilities)
 * - DRY principles (reusable components and utilities)
 * - Type safety (TypeScript throughout)
 * - Accessibility (ARIA labels, keyboard navigation)
 * - Error handling (user-friendly validation feedback)
 * - Performance (memoization where appropriate)
 */

'use client';

import React from 'react';
import { Button } from '../Button';
import { StyleSelector } from '../StyleSelector';
import { useInputForm } from './hooks/useInputForm';
import { TabButton } from './components/TabButton';
import { TextInput } from './components/TextInput';
import { AudioUpload } from './components/AudioUpload';
import { ContextSection } from './components/ContextSection';
import { ValidationError } from './components/ValidationError';
import { TAB_CONFIG, INPUT_TABS, SUBMIT_BUTTON } from './constants';
import type { StoryGenerationInput } from '@/app/create/types';

export interface InputSectionProps {
  onSubmit: (input: StoryGenerationInput) => void;
  isLoading: boolean;
}

export const InputSection: React.FC<InputSectionProps> = ({
  onSubmit,
  isLoading,
}) => {
  const {
    activeTab,
    text,
    context,
    file,
    selectedStyleId,
    showContext,
    validationError,
    setActiveTab,
    setText,
    setContext,
    setSelectedStyleId,
    setShowContext,
    handleFileChange,
    handleSubmit,
    isSubmitDisabled,
  } = useInputForm({ onSubmit, isLoading });

  const config = TAB_CONFIG[activeTab];

  return (
    <div className="max-w-3xl mx-auto w-full p-4 md:p-6">
      <div className="bg-white rounded-3xl shadow-xl p-6 md:p-8 border border-stone-100">
        {/* Tabs */}
        <div className="flex space-x-6 mb-6 border-b border-stone-100" role="tablist">
          <TabButton
            tab={INPUT_TABS.TEXT}
            activeTab={activeTab}
            onClick={setActiveTab}
          />
          <TabButton
            tab={INPUT_TABS.AUDIO}
            activeTab={activeTab}
            onClick={setActiveTab}
          />
        </div>

        {/* Header */}
        <h2 className="text-3xl font-serif text-stone-800 mb-2">{config.title}</h2>
        <p className="text-stone-500 mb-6">{config.description}</p>

        <form onSubmit={handleSubmit} className="space-y-8" noValidate>
          {/* Validation Error */}
          <ValidationError message={validationError} />

          {/* Main Input Area */}
          <div role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
            {activeTab === INPUT_TABS.TEXT ? (
              <TextInput
                value={text}
                onChange={setText}
                disabled={isLoading}
              />
            ) : (
              <AudioUpload file={file} onFileChange={handleFileChange} />
            )}
          </div>

          {/* Context Section */}
          <ContextSection
            value={context}
            onChange={setContext}
            isExpanded={showContext}
            onToggle={() => setShowContext(!showContext)}
          />

          {/* Style Selector */}
          <div className="pt-4 border-t border-stone-100">
            <StyleSelector
              selectedStyleId={selectedStyleId}
              onSelect={setSelectedStyleId}
            />
          </div>

          {/* Submit Button */}
          <div className="flex justify-end pt-4">
            <Button
              type="submit"
              disabled={isSubmitDisabled}
              isLoading={isLoading}
              className="w-full md:w-auto"
            >
              {SUBMIT_BUTTON.label}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};
