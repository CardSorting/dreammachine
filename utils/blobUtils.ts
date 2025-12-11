/**
 * Blob/Base64 Conversion Utilities
 * Environment-aware functions that work in both client and server contexts
 */

/**
 * Convert Blob to base64 string
 * Works in both browser and Node.js environments
 * 
 * @param blob - Blob to convert
 * @returns Base64 encoded string (without data URL prefix)
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  if (typeof window !== 'undefined') {
    // Browser environment - use FileReader
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        // Remove data URL prefix if present
        const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
        resolve(base64Data);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } else {
    // Node.js environment - use Buffer
    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    return buffer.toString('base64');
  }
}

/**
 * Convert base64 string to Blob
 * Works in both browser and Node.js environments
 * 
 * @param base64 - Base64 encoded string
 * @param mimeType - MIME type for the blob
 * @returns Blob instance
 */
export function base64ToBlob(base64: string, mimeType: string): Blob {
  if (typeof window !== 'undefined') {
    // Browser environment - use atob
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  } else {
    // Node.js environment - use Buffer
    const buffer = Buffer.from(base64, 'base64');
    return new Blob([buffer], { type: mimeType });
  }
}

/**
 * Convert File to base64 string (client-side convenience)
 * @param file - File object to convert
 * @returns Base64 encoded string (without data URL prefix)
 */
export async function fileToBase64(file: File): Promise<string> {
  return blobToBase64(file);
}
