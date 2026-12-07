import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { join } from 'node:path';
import { buildQuestionImageIndex } from './questionImages.js';

function questionImages() {
  const moduleId = 'virtual:question-images';
  let directory;

  return {
    name: 'question-images',
    configResolved(config) {
      directory = config.publicDir ? join(config.publicDir, 'img') : null;
    },
    resolveId(id) {
      if (id === moduleId) return '\0' + moduleId;
    },
    load(id) {
      if (id === '\0' + moduleId) {
        return 'export default ' + JSON.stringify(buildQuestionImageIndex(directory));
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), questionImages()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    watch: {
      usePolling: true,
    },
  },
});
