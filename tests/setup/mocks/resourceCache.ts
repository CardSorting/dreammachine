/**
 * Resource cache mocks
 * Mocks the resource cache to prevent real caching during tests
 */

import { vi } from 'vitest';

// Create a shared cache that will be used by the mock
const mockCache = new Map<string, any>();

// Mock at module level (Vitest hoisting)
vi.mock('@/utils/resourceCache', () => ({
  getCachedResource: vi.fn((key: string) => {
    return mockCache.get(key) || undefined;
  }),
  writeResource: vi.fn((key: string, value: any) => {
    mockCache.set(key, value);
  }),
  readResource: vi.fn((key: string, fetcher: () => Promise<any>) => {
    const cached = mockCache.get(key);
    if (cached) return cached;
    return fetcher().then((value) => {
      mockCache.set(key, value);
      return value;
    });
  }),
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
  const resourceCache = require('@/utils/resourceCache');
  resourceCache.getCachedResource.mockClear();
  resourceCache.writeResource.mockClear();
  resourceCache.readResource.mockClear();
}
