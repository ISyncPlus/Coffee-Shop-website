import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: import.meta.dirname },   // this folder is the whole project, whatever sits above it
  // fonts and 3D models are kept by the browser for a week, so a second visit doesn't fetch them again
  headers: async () => ['/fonts/:file*', '/models/:file*'].map(source => ({ source, headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }] })),
};

export default config;
