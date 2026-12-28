import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kete Dei', short_name: 'Kete Dei', description: 'Your Style. Your Time.', start_url: '/', display: 'standalone',
    background_color: '#f5f1e9', theme_color: '#171717',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }],
  };
}
