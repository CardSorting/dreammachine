/**
 * Hashtag utility functions
 * Functions for extracting, normalizing, and validating hashtags
 */

/**
 * Extract hashtags from text
 * Finds all hashtags (words starting with #)
 * 
 * @param text - Text to extract hashtags from
 * @returns Array of hashtag strings (with # prefix)
 * 
 * @example
 * ```ts
 * const hashtags = extractHashtags("Check out this #amazing #story!");
 * // Returns: ["#amazing", "#story"]
 * ```
 */
export function extractHashtags(text: string): string[] {
  if (!text) return [];
  
  // Match hashtags: # followed by word characters
  const hashtagRegex = /#[\w]+/g;
  const matches = text.match(hashtagRegex);
  
  return matches ? [...new Set(matches)] : []; // Remove duplicates
}

/**
 * Normalize hashtag
 * Converts hashtag to lowercase and removes # prefix for storage
 * 
 * @param hashtag - Hashtag with or without # prefix
 * @returns Normalized hashtag (lowercase, no #)
 * 
 * @example
 * ```ts
 * const normalized = normalizeHashtag("#Amazing");
 * // Returns: "amazing"
 * ```
 */
export function normalizeHashtag(hashtag: string): string {
  return hashtag.replace(/^#+/, '').toLowerCase().trim();
}

/**
 * Validate hashtag
 * Checks if hashtag meets requirements
 * 
 * @param hashtag - Hashtag to validate
 * @returns Object with isValid flag and error message if invalid
 * 
 * Rules:
 * - Must be 1-50 characters (after removing #)
 * - Can only contain letters, numbers, and underscores
 * - Cannot be empty
 */
export function validateHashtag(hashtag: string): { isValid: boolean; error?: string } {
  const normalized = normalizeHashtag(hashtag);
  
  if (!normalized) {
    return { isValid: false, error: 'Hashtag cannot be empty' };
  }
  
  if (normalized.length > 50) {
    return { isValid: false, error: 'Hashtag must be 50 characters or less' };
  }
  
  if (normalized.length < 1) {
    return { isValid: false, error: 'Hashtag must be at least 1 character' };
  }
  
  // Only allow letters, numbers, and underscores
  if (!/^[a-z0-9_]+$/.test(normalized)) {
    return { isValid: false, error: 'Hashtag can only contain letters, numbers, and underscores' };
  }
  
  return { isValid: true };
}

/**
 * Format hashtag for display
 * Adds # prefix if not present and capitalizes first letter
 * 
 * @param hashtag - Hashtag to format
 * @returns Formatted hashtag with # prefix
 */
export function formatHashtag(hashtag: string): string {
  const normalized = normalizeHashtag(hashtag);
  return `#${normalized}`;
}

/**
 * Extract and validate hashtags from text
 * 
 * @param text - Text to extract hashtags from
 * @returns Array of valid normalized hashtags
 */
export function extractAndValidateHashtags(text: string): string[] {
  const hashtags = extractHashtags(text);
  const validHashtags: string[] = [];
  
  for (const hashtag of hashtags) {
    const normalized = normalizeHashtag(hashtag);
    const validation = validateHashtag(normalized);
    
    if (validation.isValid) {
      validHashtags.push(normalized);
    }
  }
  
  return [...new Set(validHashtags)]; // Remove duplicates
}
