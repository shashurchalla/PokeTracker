import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import vercel from './vercel.json' with { type: 'json' };

// The local preview sends the same security headers as the live site.
const headers = Object.fromEntries(vercel.headers.flatMap((h) => h.headers.map(({ key, value }) => [key, value])));

export default defineConfig({ plugins: [react()], preview: { headers } });
