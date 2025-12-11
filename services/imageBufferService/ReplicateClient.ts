/**
 * Shared Replicate Client
 * Reuses a single Replicate instance for connection pooling and better performance
 * 
 * @module services/imageBufferService/ReplicateClient
 */

import Replicate from "replicate";

// Singleton Replicate client instance
let replicateClient: Replicate | null = null;

/**
 * Get or create the shared Replicate client instance
 * Reuses connections for better performance
 */
export function getReplicateClient(): Replicate {
  if (!replicateClient) {
    const apiToken = process.env.NEXT_PUBLIC_REPLICATE_API_TOKEN || process.env.REPLICATE_API_TOKEN;
    if (!apiToken) {
      throw new Error("Replicate API token not found. Please set NEXT_PUBLIC_REPLICATE_API_TOKEN (or REPLICATE_API_TOKEN) environment variable.");
    }
    
    replicateClient = new Replicate({ 
      auth: apiToken,
      // Replicate SDK handles HTTP/2 and connection pooling internally
      // By reusing the instance, we benefit from connection reuse
    });
  }
  
  return replicateClient;
}

/**
 * Reset the client (for testing or token updates)
 */
export function resetReplicateClient(): void {
  replicateClient = null;
}
