import path from "path";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep the dev server's hot-reload output separate from production builds.
  // This prevents concurrent `next dev` / `next build` runs from deleting or
  // replacing manifests and webpack chunks used by the other process.
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  reactStrictMode: true,
  outputFileTracingRoot: process.cwd(),
  async headers() {
    return [
      {
        source: "/tools/:path*",
        headers: [
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors *",
          },
        ],
      },
    ];
  },
  webpack: (config, { isServer }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      sharp$: false,
      "onnxruntime-node$": false,
      "@huggingface/transformers": isServer
        ? false
        : path.resolve(
            process.cwd(),
            "node_modules/@huggingface/transformers/dist/transformers.web.js",
          ),
    };

    if (!isServer) {
      config.module.rules.push({
        test: /\.m?js$/,
        include: [
          path.resolve(process.cwd(), "node_modules/@huggingface/transformers"),
          path.resolve(process.cwd(), "node_modules/onnxruntime-web"),
        ],
        parser: {
          url: false,
        },
      });
    }

    return config;
  },
};

export default nextConfig;
