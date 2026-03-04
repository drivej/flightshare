// import { defineConfig } from 'vite';
// import react from '@vitejs/plugin-react';

// // https://vite.dev/config/
// export default defineConfig({
//   plugins: [react()],
//   server: {
//     // Setting host to true or '0.0.0.0' exposes the server to your local network
//     host: true,
//     // https: true,
//     port: 80, // You can specify any port; 3000 is common for web apps
//     strictPort: true, // Fail if port 3000 is already in use
//   },
// });

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ['clutsygirl.com','www.clutsygirl.com'],
    host: '0.0.0.0',
    port: 3000,
    proxy: {
      '/api': 'http://localhost:3001',
      '/share': 'http://localhost:3001',
      '/': {
        target: 'http://localhost:3001',
        bypass(req) {
          // Only proxy root requests that have all three flight params
          const qs = req.url?.split('?')[1] ?? '';
          const p = new URLSearchParams(qs);
          if (p.has('airline') && p.has('number') && p.has('date')) return undefined;
          return req.url; // serve normally from Vite
        },
      },
    },
  },
});
