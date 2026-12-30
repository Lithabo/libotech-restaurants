import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV !== 'production';
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tile.openstreetmap.org",
  "font-src 'self'",
  `connect-src 'self'${dev ? ' ws:' : ''}`,
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
].join('; ');

export default {
  poweredByHeader: false,
  allowedDevOrigins: ['*.localhost'],
  serverExternalPackages: ['@react-pdf/renderer', 'sharp'],
  experimental: { serverActions: { bodySizeLimit: '9mb' } },
  // The starter menus' photos are read by the server when LiboTech adds a kitchen.
  outputFileTracingIncludes: { '/libotech/control/**': ['./assets/samples/*'], '/media/**': ['./assets/kitchens/**/*'], '/libotech/media/**': ['./assets/kitchens/**/*'] },
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        { key: 'Content-Security-Policy', value: csp },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
      ],
    },
  ],
} satisfies NextConfig;
