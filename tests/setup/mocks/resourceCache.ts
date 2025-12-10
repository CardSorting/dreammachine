/**
 * Resource cache mocks
 * Mocks the resource cache to prevent real caching during tests
 */

import { vi } from 'vitest';

// Create a shared cache that will be used by the mock
const mockCache = new Map<string, any>();

// Store references to mock functions
const mockGetCachedResource = vi.fn((key: string) => {
  return mockCache.get(key) || undefined;
});
const mockWriteResource = vi.fn((key: string, value: any) => {
  mockCache.set(key, value);
});
const mockReadResource = vi.fn((key: string, fetcher: () => Promise<any>) => {
  const cached = mockCache.get(key);
  if (cached) return cached;
  return fetcher().then((value) => {
    mockCache.set(key, value);
    return value;
  });
});

// Mock at module level (Vitest hoisting)
vi.mock('@/utils/resourceCache', () => ({
  getCachedResource: mockGetCachedResource,
  writeResource: mockWriteResource,
  readResource: mockReadResource,
  clearResourceCache: vi.fn(() => {
    mockCache.clear();
  }),
}));

export function setupResourceCacheMocks() {
  // Mocks are already set up at module level
  mockCache.clear();
}

export function resetResourceCacheMocks() {
  mockCache.clear();
  mockGetCachedResource.mockClear();
  mockWriteResource.mockClear();
  mockReadResource.mockClear();
}
