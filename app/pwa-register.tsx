
'use client';

import { useEffect } from 'react';

export default function PWARegister() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) {
      return;
    }

    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        console.log('Rasu Finance PWA registered:', registration.scope);
      })
      .catch((error: unknown) => {
        console.error('PWA registration failed:', error);
      });
  }, []);

  return null;
}
