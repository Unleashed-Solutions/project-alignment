import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.75", "*.trycloudflare.com", "*.loca.lt"],
  devIndicators: false,
};

export default nextConfig;
