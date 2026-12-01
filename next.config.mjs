import path from 'path';

/** @type {import('next').NextConfig} */

const nextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ['lucide-react', 'recharts', 'clsx', 'tailwind-merge'],
  },
  images: {
    unoptimized: true,
  },
  webpack: (config, { dev }) => {
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      '@vladmandic/human': path.resolve(
        process.cwd(),
        'node_modules/@vladmandic/human/dist/human.esm.js'
      ),
    };
    if (dev) {
      config.watchOptions = {
        ...(config.watchOptions || {}),
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/.next/**',
          '**/out/**',
          '**/models/**',
          '**/training_data/**',
          '**/data/**',
          '**/.data/**',
          '**/services/**',
          '**/.venv*/**',
          '**/.agents/**',
          '**/docs/**',
          '**/dataset/**',
          '**/scripts/**',
          '**/web/**',
          '**/db/**',
          '**/public/models/**',
          '**/public/mock/**',
          '**/*.onnx',
          '**/*.gguf',
          '**/scratch/**',
          '**/logs/**',
        ],
      };
    }
    return config;
  },
};

export default nextConfig;
