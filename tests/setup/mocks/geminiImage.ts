/**
 * Gemini Image Generation API mocks
 * Prevents costly Gemini image generation API calls during testing
 */

import { vi } from 'vitest';

// Mock base64 image data (minimal valid PNG)
const MOCK_IMAGE_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// Create mock functions
const mockGeneratePageImage = vi.fn().mockResolvedValue(MOCK_IMAGE_BASE64);
const mockGeneratePageImagePortrait = vi.fn().mockResolvedValue(MOCK_IMAGE_BASE64);
const mockGenerateStoryStructure = vi.fn();
const mockGenerateStoryStructureFromAudio = vi.fn();
const mockCheckApiKeySelection = vi.fn().mockResolvedValue(true);
const mockOpenApiKeySelection = vi.fn().mockResolvedValue(undefined);

// Mock at module level (Vitest hoisting)
vi.mock('@/services/geminiService', () => ({
  generatePageImage: mockGeneratePageImage,
  generatePageImagePortrait: mockGeneratePageImagePortrait,
  generateStoryStructure: mockGenerateStoryStructure,
  generateStoryStructureFromAudio: mockGenerateStoryStructureFromAudio,
  checkApiKeySelection: mockCheckApiKeySelection,
  openApiKeySelection: mockOpenApiKeySelection,
}));

export function setupGeminiImageMocks() {
  // Setup default responses
  mockGeneratePageImage.mockResolvedValue(MOCK_IMAGE_BASE64);
  mockGeneratePageImagePortrait.mockResolvedValue(MOCK_IMAGE_BASE64);
}

// Export getters for mocked functions (for use in tests)
export function getMockGeneratePageImage() {
  return mockGeneratePageImage;
}

export function getMockGeneratePageImagePortrait() {
  return mockGeneratePageImagePortrait;
}

export function resetGeminiImageMocks() {
  mockGeneratePageImage.mockClear();
  mockGeneratePageImagePortrait.mockClear();
}

export const MOCK_IMAGE_DATA = MOCK_IMAGE_BASE64;
