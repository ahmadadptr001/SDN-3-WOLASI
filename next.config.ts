import type { NextConfig } from 'next'
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots'

const config: NextConfig = {
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  poweredByHeader: false,
  // Pertahankan daftar bawaan Next dan kirim metadata di <head> untuk pratinjau Telegram.
  htmlLimitedBots: new RegExp(HTML_LIMITED_BOT_UA_RE.source + '|TelegramBot', 'i'),
  devIndicators: false,
  images: {
    formats: ['image/webp'],
    localPatterns: [{ pathname: '/images/**', search: '' }],
    qualities: [75, 85, 90],
    deviceSizes: [360, 480, 640, 768, 1024, 1280, 1536, 1920],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
    ]
  },
}

export default config
