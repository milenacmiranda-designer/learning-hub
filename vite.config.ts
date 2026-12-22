import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// Um build de artifact sem VITE_ARTIFACT abre em "Página não encontrada".
if (process.env.ARTIFACT_BUILD) process.env.VITE_ARTIFACT = '1';

export default defineConfig({
  // Build do artifact publicado usa caminhos relativos e sai em dist-artifact.
  base: process.env.ARTIFACT_BUILD ? './' : '/',
  build: {
    // A fonte vai embutida no CSS: o frame do claude.ai tem origem opaca, e
    // arquivo de fonte separado pode ser recusado por CORS.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? true : undefined),
  },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
      // Opcionais do jsPDF que o relatório não usa; sem isto pesam ~400 kB.
      html2canvas: path.resolve(import.meta.dirname, './src/stubs/empty.ts'),
      canvg: path.resolve(import.meta.dirname, './src/stubs/empty.ts'),
      dompurify: path.resolve(import.meta.dirname, './src/stubs/empty.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
