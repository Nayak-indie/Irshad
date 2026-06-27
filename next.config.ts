import type { NextConfig } from "next";

const isTauriBuild = process.env.TAURI_BUILD === "1";

const nextConfig: NextConfig = {
  typedRoutes: !isTauriBuild,
  ...(isTauriBuild
    ? {
        output: "export",
        images: { unoptimized: true },
        trailingSlash: false,
      }
    : {
        allowedDevOrigins: [
          "127.0.0.1",
          "http://127.0.0.1:3000",
          "localhost",
          "http://localhost:3000",
          "tauri://localhost",
          "https://tauri.localhost",
        ],
      }),
};

export default nextConfig;
