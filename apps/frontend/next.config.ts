
import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';
import path from 'path';

//const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const configuredBasePath = (process.env.NEXT_PUBLIC_BASE_PATH || '').trim();
const normalizedBasePath = configuredBasePath
  ? `/${configuredBasePath.replace(/^\/+|\/+$/g, '')}`
  : '';
const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['primereact'],
  devIndicators: false,
 // ...(basePath ? { basePath, assetPrefix: basePath } : {}),
//outputFileTracingRoot: path.resolve(__dirname),
  outputFileTracingRoot: path.resolve(__dirname),
  ...(normalizedBasePath ? { basePath: normalizedBasePath } : {}),
  ...(normalizedBasePath ? { assetPrefix: normalizedBasePath } : {}),
  // We keep Apache as the reverse proxy for /api → Nest (no Next rewrites needed)

  turbopack: {
    root: path.resolve(__dirname),
  },
};

const withNextIntl = createNextIntlPlugin();
export default withNextIntl(nextConfig);

