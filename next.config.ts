import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: import.meta.dirname },   // this folder is the whole project, whatever sits above it
  // on the live site, browsers keep the fonts and 3D models for a week, so a second visit doesn't fetch them again
  headers: async () => (process.env.NODE_ENV === 'production' ? ['/fonts/:file*', '/models/:file*'] : []).map(source => ({ source, headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=86400' }] })),
};

export default config;
