/**
 * Unified Replicate Client Service
 * Centralized Replicate client creation for both client and server environments
 * Replaces old ReplicateClient.ts with improved architecture
 * 
 * @module services/imageBufferService/core/ReplicateClientService
 */

import Replicate from "replicate";

// Singleton Replicate client instance
let replicateClient: Replicate | null = null;

/**
 * Get or create the shared Replicate client instance
 * Works in both client and server environments
 * Reuses connections for better performance
 * 
 * @returns Replicate client instance
 */
export function getReplicateClient(): Replicate {
  if (!replicateClient) {
    const apiToken = process.env.NEXT_PUBLIC_REPLICATE_API_TOKEN || process.env.REPLICATE_API_TOKEN;
    if (!apiToken) {
      console.error('[Replicate] API token not found in environment variables');
      throw new Error(
        "Replicate API token not found. Please set NEXT_PUBLIC_REPLICATE_API_TOKEN (or REPLICATE_API_TOKEN) environment variable."
      );
    }
    
    console.log(`[Replicate] Initializing client with token: ${apiToken.substring(0, 10)}...${apiToken.substring(apiToken.length - 4)}`);
    replicateClient = new Replicate({ 
      auth: apiToken,
      // Replicate SDK handles HTTP/2 and connection pooling internally
      // By reusing the instance, we benefit from connection reuse
    });
    console.log('[Replicate] Client initialized successfully');
  }
  
  return replicateClient;
}

/**
 * Reset the client (for testing or token updates)
 * Useful for testing or when API token changes
 */
export function resetReplicateClient(): void {
  replicateClient = null;
}
