import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./i18n.ts');

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  // WebCodecs and other browser APIs work client-side only, no special config needed
  // For self-hosted deployment
  output: 'standalone',
  
  // Mark server-only packages as external to prevent bundling in client code
  serverExternalPackages: [
    'ioredis',
    'bullmq',
  ],
  
  // Enable instrumentation hook for server startup initialization
  // This allows running code (like starting BullMQ workers) when the server starts
  // Note: instrumentationHook is automatically enabled in Next.js 13.2+ when instrumentation.ts exists
  experimental: {
    serverActions: {
      bodySizeLimit: '350mb', // Supports video uploads up to 200MB with buffer
    },
    // Optimize build performance
    optimizePackageImports: [
      '@supabase/supabase-js',
      '@tanstack/react-query',
      'next-intl',
    ],
    // Disable build-time optimizations that might cause stalls
    optimizeCss: false, // Disable CSS optimization during build to prevent stalls
  },
  
  // Enable compression for better performance
  compress: true,
  
  // Production source maps disabled for faster builds and smaller output
  // Note: swcMinify is always enabled in Next.js 13+ and removed in Next.js 16
  productionBrowserSourceMaps: false,
  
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
      // These modules will be treated as external in client builds
    },
    resolveExtensions: ['.tsx', '.ts', '.jsx', '.js', '.mjs', '.json'],
  },
  
  // Fallback webpack config for compatibility (if not using Turbopack)
  webpack: (config, { isServer }) => {
    if (!isServer) {
      // Exclude server-only Node.js built-in modules from client bundle
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        dns: false,
        child_process: false,
        worker_threads: false,
        crypto: false,
        stream: false,
        url: false,
        zlib: false,
        http: false,
        https: false,
        os: false,
        path: false,
        util: false,
      };
      
      // Mark server-only packages as external to prevent bundling
      // These packages use Node.js APIs that don't exist in the browser
      const serverOnlyPackages = [
        'ioredis',
        '@supabase/supabase-js', // Only if used server-side
        'bullmq', // Queue processing
      ];
      
      config.externals = config.externals || [];
      if (Array.isArray(config.externals)) {
        config.externals.push(...serverOnlyPackages);
      } else {
        config.externals = [config.externals, ...serverOnlyPackages];
      }
    }
    return config;
  },
  
  // Redirect legacy routes to new feed route
  // Note: These redirects will be handled by middleware for locale-aware routing
  // The middleware will redirect to /en/feed (or user's locale) automatically
  async redirects() {
    return [
      {
        source: '/discover',
        destination: '/en/feed',
        permanent: true,
      },
      {
        source: '/videos',
        destination: '/en/feed',
        permanent: true,
      },
      {
        source: '/dashboard',
        destination: '/en/feed',
        permanent: true,
      },
      {
        source: '/landing',
        destination: '/en',
        permanent: true,
      },
    ];
  },
};

export default withNextIntl(nextConfig);

