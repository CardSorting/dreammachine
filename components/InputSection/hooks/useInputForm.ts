/**
 * Custom hook for managing input form state
 * Separates form logic from UI presentation
 */

import { useState, useCallback, useMemo } from 'react';
import type { StoryGenerationInput } from '@/app/create/types';
import { DEFAULT_STYLE_ID } from '@/data/styles/registry';
import { fileToBase64 } from '@/utils/fileUtils';
import { 
  validateStoryInput, 
  isAudioFileReady,
} from '@/app/create/utils/validation';
import { formatErrorMessage } from '@/app/create/utils/errorUtils';
import { INPUT_TABS } from '../constants';
import { isValidAudioFile } from '../utils';

interface UseInputFormOptions {
  onSubmit: (input: StoryGenerationInput) => void | Promise<void>;
  isLoading: boolean;
}

interface UseInputFormReturn {
  // State
  context: string;
  file: File | null;
  selectedStyleId: string;
  showContext: boolean;
  validationError: string | null;
  
  // Actions
  setContext: (context: string) => void;
  setFile: (file: File | null) => void;
  setSelectedStyleId: (styleId: string) => void;
  setShowContext: (show: boolean) => void;
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
  
  // Computed
  isSubmitDisabled: boolean;
}

/**
 * Manages all form state and submission logic
 */
export function useInputForm({
  onSubmit,
  isLoading,
}: UseInputFormOptions): UseInputFormReturn {
  const [context, setContext] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [selectedStyleId, setSelectedStyleId] = useState(DEFAULT_STYLE_ID);
  const [showContext, setShowContext] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0] || null;
    setFile(selectedFile);
    setValidationError(null); // Clear error when file changes
  }, []);

  const createInputPayload = useCallback((
    data: string,
    file: File | null
  ): StoryGenerationInput => {
    return {
      type: INPUT_TABS.AUDIO,
      data,
      mimeType: file?.type,
      file: file || undefined,
      styleId: selectedStyleId,
      context: context.trim() || undefined,
    };
  }, [selectedStyleId, context]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (!isValidAudioFile(file)) {
      setValidationError('Please select a valid audio file');
      return;
    }

    if (!file) {
      setValidationError('Audio file is required');
      return;
    }

    try {
      const base64Data = await fileToBase64(file);
      const input = createInputPayload(base64Data, file);
      const validation = validateStoryInput(input);
      
      if (!validation.isValid) {
        setValidationError(validation.error || 'Invalid audio file');
        return;
      }
      
      await onSubmit(input);
    } catch (error) {
      // Use centralized error formatting utility
      const errorMessage = formatErrorMessage(error) || 'Failed to process audio file';
      setValidationError(errorMessage);
    }
  }, [file, createInputPayload, onSubmit]);

  const isSubmitDisabled = useMemo(() => {
    if (isLoading) return true;
    
    // For audio, check that file is valid and ready
    return !isAudioFileReady(file);
  }, [file, isLoading]);

  return {
    // State
    context,
    file,
    selectedStyleId,
    showContext,
    validationError,
    
    // Actions
    setContext,
    setFile,
    setSelectedStyleId,
    setShowContext,
    handleFileChange,
    handleSubmit,
    
    // Computed
    isSubmitDisabled,
  };
}
