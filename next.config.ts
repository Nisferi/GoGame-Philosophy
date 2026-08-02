import type { NextConfig } from "next";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

const nextConfig: NextConfig = {
  output: isGitHubPages ? "export" : undefined,
  basePath: isGitHubPages ? "/GoGame-Philosophy" : "",
  assetPrefix: isGitHubPages ? "/GoGame-Philosophy" : "",
  images: { unoptimized: true },
};

export default nextConfig;
