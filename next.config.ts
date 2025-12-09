import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  // WebCodecs and other browser APIs work client-side only, no special config needed
  // For self-hosted deployment
  output: 'standalone',
};

export default nextConfig;

