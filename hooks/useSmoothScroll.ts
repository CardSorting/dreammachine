'use client';

import { useCallback } from 'react';
import { scrollToElement, type ScrollOptions } from '../utils/scrollUtils';

/**
 * Custom hook for smooth scrolling behavior
 * @returns Object with scrollToSection function
 */
export function useSmoothScroll() {
  const scrollToSection = useCallback(
    (id: string, options?: ScrollOptions) => {
      scrollToElement(id, options);
    },
    []
  );

  return { scrollToSection };
}

