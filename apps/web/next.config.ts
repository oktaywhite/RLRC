import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@rlrc/shared-types", "@rlrc/i18n"],
  reactStrictMode: true,
};

export default nextConfig;
