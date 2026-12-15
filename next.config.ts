import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
