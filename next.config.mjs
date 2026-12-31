/** @type {import('next').NextConfig} */
const nextConfig = {
  // The shared core in src/ uses NodeNext-style ".js" import specifiers that
  // actually point at ".ts" files. Teach the bundler to resolve ".js" -> ".ts"
  // so Next can consume the same files the CLI does, unchanged.
  //
  // Turbopack (the Next 16 default) resolution extensions:
  turbopack: {
    resolveExtensions: [".ts", ".tsx", ".js", ".jsx", ".json", ".mjs"],
  },
  // Fallback for webpack builds (next build --webpack):
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
    };
    return config;
  },
};

export default nextConfig;
