/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
  allowedDevOrigins: [
    "172.24.4.137",
    "*.172.24.4.137",
    "localhost",
    "127.0.0.1",
  ],
}

export default nextConfig
