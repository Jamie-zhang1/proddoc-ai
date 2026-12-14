import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: process.env.NEXT_PUBLIC_PRODDOC_PATH || "",
  devIndicators: false,
  experimental: {
    cpus: 1,
    workerThreads: true,
  },
  webpack: (config) => config,
};

export default nextConfig;
