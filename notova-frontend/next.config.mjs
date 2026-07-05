/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  // Use relative paths so the static export works inside a Chrome extension
  // Chrome extension base is the extension root, so we need the full path prefix
  assetPrefix: './',
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  trailingSlash: false,
}

export default nextConfig
