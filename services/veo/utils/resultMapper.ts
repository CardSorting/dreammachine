/**
 * Result Mapper Utility
 * Centralizes result mapping logic to eliminate duplication
 * Handles conversion between batch results and page-indexed results
 */

import type { GenerationResult, BatchGenerationResult } from '../orchestration/types';
import type { StoryPage } from '@/types';

/**
 * Map batch results to page-indexed results for story transitions
 */
export interface PageResultMapping {
  pageIndex: number;
  result: GenerationResult;
}

/**
 * Map batch results back to page indices
 * Used when batch results need to be mapped to specific pages in a story
 */
export function mapBatchResultsToPages(
  batchResults: GenerationResult[],
  storyPages: StoryPage[],
  shouldIncludePage: (page: StoryPage, index: number) => boolean
): PageResultMapping[] {
  const pageResults: PageResultMapping[] = [];
  let resultIndex = 0;

  for (let pageIndex = 0; pageIndex < storyPages.length; pageIndex++) {
    if (shouldIncludePage(storyPages[pageIndex], pageIndex)) {
      const result = resultIndex < batchResults.length
        ? batchResults[resultIndex]
        : {
            success: false,
            error: 'No result available',
          };
      
      pageResults.push({
        pageIndex,
        result,
      });
      
      resultIndex++;
    }
  }

  return pageResults;
}

/**
 * Map batch results to page indices for specific pages array
 * Used when generating transitions for a subset of pages
 */
export function mapBatchResultsToPageArray(
  batchResults: GenerationResult[],
  pages: StoryPage[],
  maxPages?: number
): PageResultMapping[] {
  const results: PageResultMapping[] = [];
  const limit = maxPages ?? pages.length - 1;
  
  for (let i = 0; i < limit && i < batchResults.length; i++) {
    results.push({
      pageIndex: i,
      result: batchResults[i],
    });
  }

  return results;
}

/**
 * Convert page result mappings to batch generation result format
 */
export function convertPageResultsToBatchResult(
  pageResults: PageResultMapping[]
): BatchGenerationResult {
  const results = pageResults.map(pr => pr.result);
  const successful = results.filter(r => r.success && r.videoUrl).length;
  const failed = results.filter(r => !r.success).length;
  const cached = results.filter(r => r.cacheHit).length;

  return {
    results,
    total: results.length,
    successful,
    failed,
    cached,
  };
}

/**
 * Extract statistics from batch results
 */
export function extractBatchStatistics(results: GenerationResult[]): {
  total: number;
  successful: number;
  failed: number;
  cached: number;
} {
  return {
    total: results.length,
    successful: results.filter(r => r.success && r.videoUrl).length,
    failed: results.filter(r => !r.success).length,
    cached: results.filter(r => r.cacheHit).length,
  };
}

/**
 * Filter results by success status
 */
export function filterSuccessfulResults(results: GenerationResult[]): GenerationResult[] {
  return results.filter(r => r.success && r.videoUrl);
}

/**
 * Filter results by failure status
 */
export function filterFailedResults(results: GenerationResult[]): GenerationResult[] {
  return results.filter(r => !r.success);
}

/**
 * Get first successful result
 */
export function getFirstSuccessfulResult(results: GenerationResult[]): GenerationResult | null {
  return filterSuccessfulResults(results)[0] || null;
}

/**
 * Get all errors from results
 */
export function extractErrors(results: GenerationResult[]): string[] {
  return filterFailedResults(results)
    .map(r => r.error)
    .filter((error): error is string => typeof error === 'string');
}
