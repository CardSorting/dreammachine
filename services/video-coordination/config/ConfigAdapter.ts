/**
 * Configuration Adapter
 * Adapters for converting between different config formats
 */

import type { UnifiedConfigProvider } from './UnifiedConfigProvider';
import type { VideoEncodingConfig } from '../interfaces/IConfigProvider';

/**
 * Get video encoding config from provider
 * Modern implementation - no legacy adapters
 */
export function getVideoEncodingConfig(
  provider: UnifiedConfigProvider,
  config: Partial<VideoEncodingConfig>
): VideoEncodingConfig {
  return provider.getVideoEncodingConfig(config);
}
