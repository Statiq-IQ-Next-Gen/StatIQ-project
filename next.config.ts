import type { NextConfig } from "next";

const backend = process.env.BACKEND_URL?.trim() ||
  (process.env.NODE_ENV === "production"
    ? (() => { throw new Error("BACKEND_URL must be configured for production Next.js rewrites."); })()
    : "http://127.0.0.1:4000");
if (process.env.RAILWAY_ENVIRONMENT === "production") {
  const parsed = new URL(backend);
  if (parsed.protocol !== "http:" || !parsed.hostname.endsWith(".railway.internal")) {
    throw new Error("Production BACKEND_URL must use private Railway DNS.");
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${backend}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
