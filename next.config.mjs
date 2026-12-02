/** @type {import('next').NextConfig} */
const nextConfig = {
  reactCompiler: true,
  experimental: {
    // The (Tailwind, small) CSS goes in a <style> in the HTML instead of a render-blocking <link>.
    inlineCss: true,
  },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'images.igdb.com' },
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'image.api.playstation.com' },
      { protocol: 'https', hostname: '*.supabase.co', pathname: '/storage/v1/object/public/**' },
    ],
    qualities: [75, 90, 100],
    // srcset widths = Next's defaults + IGDB's own variant widths (IgdbImage maps each width to the
    // smallest IGDB size that covers it). Without 889 a ~860px slot jumped from 828 to 1080 → a 1280px file.
    deviceSizes: [569, 640, 750, 828, 889, 1080, 1200, 1280, 1920, 2048, 3840],
    imageSizes: [32, 48, 64, 90, 96, 128, 180, 256, 264, 384, 528],
  },
  // The old "editar perfil" page: profile editing lives in Ajustes → Perfil. Not permanent, so the URL stays
  // free to reuse (browsers don't cache a 307).
  async redirects() {
    return [{ source: '/user/edit', destination: '/settings?tab=perfil', permanent: false }];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-XSS-Protection',
            value: '1; mode=block',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
          },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "img-src 'self' https://images.igdb.com https://res.cloudinary.com https://image.api.playstation.com https://*.supabase.co https://hcaptcha.com https://*.hcaptcha.com data: blob:",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://hcaptcha.com https://*.hcaptcha.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://hcaptcha.com https://*.hcaptcha.com",
              "font-src 'self' https://fonts.gstatic.com data:",
              "connect-src 'self' ws: wss: https://hcaptcha.com https://*.hcaptcha.com",
              "frame-src https://hcaptcha.com https://*.hcaptcha.com",
              "worker-src 'self' blob:",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
