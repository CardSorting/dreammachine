import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  // WebCodecs and other browser APIs work client-side only, no special config needed
  // For self-hosted deployment
  output: 'standalone',
  
  // Enable instrumentation hook for server startup initialization
  // This allows running code (like starting BullMQ workers) when the server starts
  // Note: instrumentationHook is automatically enabled in Next.js 13.2+ when instrumentation.ts exists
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
  
  // Configure Turbopack to exclude server-only packages from client bundles
  // Prevents ioredis and other server dependencies from being bundled in client code
  turbopack: {
    resolveAlias: {
      // Prevent server-only modules from being resolved in client bundles
    },
  },
  
  // Fallback webpack config for compatibility (if not using Turbopack)
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Exclude server-only packages from client bundle
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        dns: false,
        child_process: false,
      };
      
      // Mark server-only packages as external
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push('ioredis');
      } else {
        config.externals = [config.externals, 'ioredis'];
      }
    }
    return config;
  },
  
  // Redirect legacy routes to new feed route
  async redirects() {
    return [
      {
        source: '/discover',
        destination: '/feed',
        permanent: true,
      },
      {
        source: '/videos',
        destination: '/feed',
        permanent: true,
      },
      {
        source: '/dashboard',
        destination: '/feed',
        permanent: true,
      },
      {
        source: '/landing',
        destination: '/',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;

