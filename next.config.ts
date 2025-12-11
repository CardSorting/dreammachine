import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  // WebCodecs and other browser APIs work client-side only, no special config needed
  // For self-hosted deployment
  output: 'standalone',
  
  // Server Actions configuration for video uploads
  // Videos can be up to 200MB (see services/storage/videoStorage.ts: MAX_VIDEO_SIZE)
  // Set limit to 250MB to provide buffer for FormData overhead
  experimental: {
    serverActions: {
      bodySizeLimit: '350mb', // Supports video uploads up to 200MB with buffer
    },
  },
  
  // Enable compression for better performance
  compress: true,
  
  // Optimize images (if using Next.js Image component)
  images: {
    // Allow external image domains if needed
    remotePatterns: [],
  },
};

export default nextConfig;

