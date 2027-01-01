const live = Boolean(process.env.NEXT_PUBLIC_ROOT_DOMAIN);
const https = live || Boolean(process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"));
const dev = process.env.NODE_ENV === "development";
// Everything the site uses comes from the site itself. Next.js needs its small inline scripts.
const policy = [
  "default-src 'self'", `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'",
  `connect-src 'self'${dev ? " ws:" : ""}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'", ...(live ? ["upgrade-insecure-requests"] : []),
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  // Talks to WhatsApp and loads its own parts while running, so it is not bundled.
  serverExternalPackages: ["@whiskeysockets/baileys", "pino"],
  agentRules: false,
  // Accounts and payouts live in ./data. Never copy them into a build.
  outputFileTracingExcludes: { "/*": ["./data/**", "./.env*"] },
  poweredByHeader: false,
  // Resumes go up to 4 MB.
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "5mb" } },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Content-Security-Policy", value: policy },
        ...(https ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
      ],
    },
    { source: "/:file(og/.*|.*\\.svg|.*\\.png|.*\\.webp)", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] },
    // A changed picture gets a new name, so browsers and Cloudflare can keep these for good. The last rule wins.
    { source: "/:folder(coast|objects|work)/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }]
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
