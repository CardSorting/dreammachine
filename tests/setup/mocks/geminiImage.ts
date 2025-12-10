/**
 * Gemini Image Generation API mocks
 * Prevents costly Gemini image generation API calls during testing
 */

import { vi } from 'vitest';

// Mock base64 image data (minimal valid PNG)
const MOCK_IMAGE_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Mock at module level (Vitest hoisting)
vi.mock('@/services/geminiService', () => ({
  generatePageImage: vi.fn().mockResolvedValue(MOCK_IMAGE_BASE64),
  generatePageImagePortrait: vi.fn().mockResolvedValue(MOCK_IMAGE_BASE64),
  generateStoryStructure: vi.fn(),
  generateStoryStructureFromAudio: vi.fn(),
  checkApiKeySelection: vi.fn().mockResolvedValue(true),
  openApiKeySelection: vi.fn().mockResolvedValue(undefined),
}));

export function setupGeminiImageMocks() {
  // Get the mocked functions
  const geminiService = require('@/services/geminiService');
  
  // Setup default responses
  geminiService.generatePageImage.mockResolvedValue(MOCK_IMAGE_BASE64);
  geminiService.generatePageImagePortrait.mockResolvedValue(MOCK_IMAGE_BASE64);
}

// Export getters for mocked functions (for use in tests)
export function getMockGeneratePageImage() {
  const geminiService = require('@/services/geminiService');
  return geminiService.generatePageImage;
}

export function getMockGeneratePageImagePortrait() {
  const geminiService = require('@/services/geminiService');
  return geminiService.generatePageImagePortrait;
}

export function resetGeminiImageMocks() {
  const geminiService = require('@/services/geminiService');
  geminiService.generatePageImage.mockClear();
  geminiService.generatePageImagePortrait.mockClear();
  mockGeneratePageImage.mockClear();
  mockGeneratePageImagePortrait.mockClear();
}

export const MOCK_IMAGE_DATA = MOCK_IMAGE_BASE64;
