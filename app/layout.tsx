
import './globals.css';
import PWARegister from './pwa-register';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Rasu Finance Manager 2027',
  description:
    'Private income, expense and savings manager in LKR.',
  applicationName: 'Rasu Finance Manager',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Rasu Finance',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: '/icons/icon-192.png',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#09090b',
  colorScheme: 'dark',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body>
  <PWARegister />
  {children}
</body>
    </html>
  );
}
