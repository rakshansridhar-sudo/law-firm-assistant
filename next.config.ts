import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Don't advertise the framework in response headers.
  poweredByHeader: false,
  // Hide the floating dev badge so screenshots stay clean.
  devIndicators: false,
  // The PDF and Word readers run on the server only.
  serverExternalPackages: ["unpdf", "mammoth"],
  // Don't generate notes files for AI coding tools in this repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default nextConfig;
