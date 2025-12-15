import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  // WebCodecs and other browser APIs work client-side only, no special config needed
  
  // Enable standalone output for containerized deployments (Cloud Run, Fly.io, Docker)
  // This creates a self-contained server.js file with all dependencies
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
    // Configure middleware body size limit to handle large request bodies
    middlewareClientMaxBodySize: '350mb',
    // Optimize build performance
    optimizePackageImports: [
      '@tanstack/react-query',
      'better-auth',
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
        'bullmq', // Queue processing
        '@neondatabase/serverless',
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
  
  // Redirect legacy routes to profile or create
  async redirects() {
    return [
      {
        source: '/discover',
        destination: '/create',
        permanent: true,
      },
      {
        source: '/videos',
        destination: '/create',
        permanent: true,
      },
      {
        source: '/dashboard',
        destination: '/create',
        permanent: true,
      },
      {
        source: '/feed',
        destination: '/create',
        permanent: true,
      },
      {
        source: '/landing',
        destination: '/',
        permanent: true,
      },
      // Redirect old locale routes to new non-locale routes
      {
        source: '/en/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/es/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/fr/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/de/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/it/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/pt/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/ja/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/zh-CN/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/ko/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/ar/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/ru/:path*',
        destination: '/:path*',
        permanent: true,
      },
      {
        source: '/hi/:path*',
        destination: '/:path*',
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
