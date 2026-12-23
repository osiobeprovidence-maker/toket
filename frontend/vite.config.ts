import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: process.env.VERCEL_ENV === 'production' ? {'import.meta.env.VITE_EVENT_EXPERIENCE': JSON.stringify('true'),'import.meta.env.VITE_CONVEX_URL': JSON.stringify('https://fantastic-labrador-205.eu-west-1.convex.cloud'),'import.meta.env.VITE_CONVEX_SITE_URL': JSON.stringify('https://fantastic-labrador-205.eu-west-1.convex.site')} : process.env.VERCEL_ENV === 'preview' && ['codex/event-experience','codex/profile-activity-centre','codex/shared-event-activity','codex/tocket-wrapped'].includes(process.env.VERCEL_GIT_COMMIT_REF || '') ? {
    'import.meta.env.VITE_EVENT_EXPERIENCE': JSON.stringify('true'),
    'import.meta.env.VITE_CONVEX_URL': JSON.stringify('https://kindhearted-setter-792.eu-west-1.convex.cloud'),
    'import.meta.env.VITE_CONVEX_SITE_URL': JSON.stringify('https://kindhearted-setter-792.eu-west-1.convex.site'),
  } : {},
  resolve: {
    alias: {
      '@': '/src',
    },
  },
  server: {
    port: 3000,
    open: true,
  },
});

