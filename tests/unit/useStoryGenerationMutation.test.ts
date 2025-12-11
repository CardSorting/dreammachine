/**
 * Tests for useStoryGenerationMutation hook
 * Tests React Query mutation with optimistic updates
 */

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useStoryGenerationMutation } from '@/app/create/hooks/useStoryGenerationMutation';
import type { StoryGenerationInput } from '@/app/create/types';

// Mock dependencies
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'test-user-id' },
  }),
}));

vi.mock('@/services/geminiService', () => ({
  generateStoryStructure: vi.fn(),
  generateStoryStructureFromAudio: vi.fn(),
}));

vi.mock('@/app/actions/stories', () => ({
  saveStoryAction: vi.fn(),
}));

vi.mock('@/app/actions/queue', () => ({
  enqueueStoryGenerationTextAction: vi.fn(),
  enqueueStoryGenerationAudioAction: vi.fn(),
}));

vi.mock('@/app/create/utils/storyGenerationUtils', () => ({
  saveAudioIfPresent: vi.fn(),
  attachStoryMetadata: vi.fn(),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
      mutations: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('useStoryGenerationMutation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should enqueue text story generation when useQueue is true', async () => {
    const { enqueueStoryGenerationTextAction } = await import('@/app/actions/queue');
    const { saveAudioIfPresent } = await import('@/app/create/utils/storyGenerationUtils');

    vi.mocked(enqueueStoryGenerationTextAction).mockResolvedValueOnce({
      jobId: 'test-job-id',
      error: null,
    });
    vi.mocked(saveAudioIfPresent).mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useStoryGenerationMutation(), {
      wrapper: createWrapper(),
    });

    const input: StoryGenerationInput = {
      type: 'text',
      data: 'Test story text',
      useQueue: true,
    };

    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(enqueueStoryGenerationTextAction).toHaveBeenCalledWith({
      text: 'Test story text',
      context: undefined,
      styleId: undefined,
    });
    expect(result.current.data?.jobId).toBe('test-job-id');
  });

  it('should generate story synchronously when useQueue is false', async () => {
    const { generateStoryStructure } = await import('@/services/geminiService');
    const { saveStoryAction } = await import('@/app/actions/stories');
    const { saveAudioIfPresent, attachStoryMetadata } = await import('@/app/create/utils/storyGenerationUtils');

    const mockStory = {
      id: 'story-id',
      title: 'Test Story',
      pages: [],
    };

    vi.mocked(generateStoryStructure).mockResolvedValueOnce(mockStory as any);
    vi.mocked(saveStoryAction).mockResolvedValueOnce({
      id: 'story-id',
      error: null,
    });
    vi.mocked(saveAudioIfPresent).mockResolvedValueOnce(undefined);
    vi.mocked(attachStoryMetadata).mockImplementation((story) => story);

    const { result } = renderHook(() => useStoryGenerationMutation(), {
      wrapper: createWrapper(),
    });

    const input: StoryGenerationInput = {
      type: 'text',
      data: 'Test story text',
      useQueue: false,
    };

    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(generateStoryStructure).toHaveBeenCalledWith('Test story text', undefined);
    expect(result.current.data?.story).toBeDefined();
  });

  it('should handle errors gracefully', async () => {
    const { enqueueStoryGenerationTextAction } = await import('@/app/actions/queue');
    const { saveAudioIfPresent } = await import('@/app/create/utils/storyGenerationUtils');

    vi.mocked(enqueueStoryGenerationTextAction).mockResolvedValueOnce({
      jobId: null,
      error: 'Failed to enqueue',
    });
    vi.mocked(saveAudioIfPresent).mockResolvedValueOnce(undefined);

    const { result } = renderHook(() => useStoryGenerationMutation(), {
      wrapper: createWrapper(),
    });

    const input: StoryGenerationInput = {
      type: 'text',
      data: 'Test story text',
      useQueue: true,
    };

    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isError).toBe(true);
    });

    expect(result.current.error).toBeDefined();
  });

  it('should handle audio story generation', async () => {
    const { enqueueStoryGenerationAudioAction } = await import('@/app/actions/queue');
    const { saveAudioIfPresent } = await import('@/app/create/utils/storyGenerationUtils');

    vi.mocked(enqueueStoryGenerationAudioAction).mockResolvedValueOnce({
      jobId: 'test-job-id',
      error: null,
    });
    vi.mocked(saveAudioIfPresent).mockResolvedValueOnce('audio-id');

    const { result } = renderHook(() => useStoryGenerationMutation(), {
      wrapper: createWrapper(),
    });

    const input: StoryGenerationInput = {
      type: 'audio',
      data: 'base64-audio-data',
      mimeType: 'audio/mpeg',
      useQueue: true,
    };

    result.current.mutate(input);

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });

    expect(enqueueStoryGenerationAudioAction).toHaveBeenCalledWith({
      audioBase64: 'base64-audio-data',
      mimeType: 'audio/mpeg',
      context: undefined,
      styleId: undefined,
      audioId: 'audio-id',
    });
  });
});
