import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// FiveM serves the NUI page via `nui://<resource>/web/dist/index.html`.
// The asset URLs inside index.html need to resolve relative to that path, so
// base must be './' — never a leading '/'.
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: false,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name]-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
