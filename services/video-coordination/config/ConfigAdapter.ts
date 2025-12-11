/**
 * Configuration Adapter
 * Adapters for converting between different config formats
 */

import type { UnifiedConfigProvider } from './UnifiedConfigProvider';
import type { VideoEncodingConfig } from '../interfaces/IConfigProvider';

/**
 * Adapter for legacy VideoEncodingConfig format
 */
export function adaptLegacyVideoEncodingConfig(
  provider: UnifiedConfigProvider,
  legacyConfig: Partial<VideoEncodingConfig>
): VideoEncodingConfig {
  return provider.getVideoEncodingConfig(legacyConfig);
}
