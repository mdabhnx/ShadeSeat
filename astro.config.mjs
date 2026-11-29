import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Fully static: all sun maths runs in the browser over vendored geometry,
  // so there is no server, no API key, and no per-request cost.
  output: 'static',
  vite: {
    plugins: [tailwindcss()],
  },
});
