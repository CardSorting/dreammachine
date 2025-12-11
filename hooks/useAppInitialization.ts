
import { useState, useEffect } from 'react';
import { AppState } from '../types';
import { checkApiKeyAvailability } from '../services/gemini/client';
import { initDB } from '../services/storageService';

export const useAppInitialization = () => {
  const [initialAppState, setInitialAppState] = useState<AppState>(AppState.INPUT);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        await initDB(); // Initialize IndexedDB
        // Check if project's API key (NEXT_PUBLIC_GEMINI_API_KEY) is configured
        // If set, skip API key selection modal and go directly to input
        const hasKey = await checkApiKeyAvailability();
        if (!hasKey) {
          setInitialAppState(AppState.API_KEY_SELECT);
        } else {
          setInitialAppState(AppState.INPUT);
        }
      } catch (e) {
        console.error("Failed to initialize app", e);
        setInitialAppState(AppState.INPUT); 
      } finally {
        setIsInitialized(true);
      }
    };
    init();
  }, []);

  return { initialAppState, isInitialized };
};
