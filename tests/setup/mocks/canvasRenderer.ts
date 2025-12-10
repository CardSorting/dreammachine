/**
 * Canvas renderer mocks
 */

import { vi } from 'vitest';

// Mock at module level (Vitest hoisting)
vi.mock('@/utils/canvasRenderer', () => ({
  drawFrame: vi.fn().mockResolvedValue(undefined),
  CANVAS_WIDTH: 1080,
  CANVAS_HEIGHT: 1920,
}));

vi.mock('@/lib/karaoke/renderer', () => ({
  createCanvasKaraokeRenderer: vi.fn().mockReturnValue({
    render: vi.fn(),
  }),
}));

export function setupCanvasRendererMocks() {
  // Mocks are already set up at module level
}

export function resetCanvasRendererMocks() {
  // Mocks are automatically reset by vitest
}
