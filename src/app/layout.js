import { Geist_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "./components/ToastProvider";
import CookieBanner from "./components/CookieBanner";
import ConditionalFooter from "./components/ConditionalFooter";
import AnalyticsProvider from "./components/AnalyticsProvider";

// Geist Mono is the `font-mono` face (labels, years, tags). Body text is Inter (each page's inter.className)
// and titles Anton; Geist Sans was loaded and preloaded on every page but never rendered (body uses its own
// font-family), so it's gone.
// Not preloaded: no auth page uses it, and elsewhere it's small labels (footer, tags, @username). A preload on
// every page was a "preloaded but not used" warning on login/register; the browser still fetches it as soon as
// a `font-mono` text is laid out (display: swap, metric-matched fallback until then).
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

export const metadata = {
  metadataBase: new URL('https://myrankee.com'),
  title: {
    default: 'myRankee - Tu comunidad de videojuegos en español',
    template: '%s - myRankee',
  },
  description: 'Descubre, puntúa y comparte tus videojuegos favoritos. La comunidad de videojuegos más grande en español.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    url: 'https://myrankee.com',
    siteName: 'myRankee',
    title: 'myRankee - Tu comunidad de videojuegos en español',
    description: 'Descubre, puntúa y comparte tus videojuegos favoritos. La comunidad de videojuegos más grande en español.',
    images: [{ url: '/images/LOGO.png', width: 1200, height: 630, alt: 'myRankee' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'myRankee - Tu comunidad de videojuegos en español',
    description: 'Descubre, puntúa y comparte tus videojuegos favoritos. La comunidad de videojuegos más grande en español.',
    images: ['/images/LOGO.png'],
  },
  icons: {
    icon: [
      { url: '/favicon.svg',      type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    shortcut: '/favicon.ico',
    apple:    { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  },
  // Manifest link is injected automatically from src/app/manifest.js
  appleWebApp: {
    capable: true,
    title: 'myRankee',
    // Content draws under the status bar; body pads it with env(safe-area-inset-top) in globals.css
    statusBarStyle: 'black-translucent',
  },
  other: {
    // Next only emits mobile-web-app-capable; older iOS needs the prefixed tag to open standalone
    'apple-mobile-web-app-capable': 'yes',
  },
};

export const viewport = {
  themeColor: '#0A0A0A',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="es"
      className={`${geistMono.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
    >
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          <div className="flex flex-col flex-1">
            {children}
          </div>
          <ConditionalFooter />
          <CookieBanner />
        </ToastProvider>
        <AnalyticsProvider />
      </body>
    </html>
  );
}
