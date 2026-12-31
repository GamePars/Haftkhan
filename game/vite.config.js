import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML (fonts + JS + CSS inlined) for sharing/testing; Capacitor uses the same dist/.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 4000,
    sourcemap: false,
  },
  server: { host: '0.0.0.0', port: 5173 },
});
