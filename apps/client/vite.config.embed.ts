import path from 'node:path'

import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    lib: {
      entry: path.resolve(__dirname, 'src/embed/embed.ts'),
      name: 'NataChatbotEmbed',
      formats: ['iife'],
      fileName: () => 'embed.js',
    },
    outDir: 'dist',
    emptyOutDir: false, // SPA build runs first and fills dist/; embed appends embed.js
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
    target: 'es2017',
    minify: 'esbuild',
    sourcemap: false,
  },
  define: {
    __WIDGET_URL__: JSON.stringify(
      process.env['VITE_WIDGET_URL'] ?? 'https://chat.nata-app.org',
    ),
  },
})
