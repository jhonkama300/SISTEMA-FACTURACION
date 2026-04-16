/** @type {import('next').NextConfig} */
const nextConfig = {
  // Avoid Next.js guessing a monorepo root from unrelated lockfiles.
  turbopack: {
    root: process.cwd(),
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
}

export default nextConfig
