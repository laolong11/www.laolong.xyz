import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import vue from '@vitejs/plugin-vue';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function copyLegacyStaticDirs(): Plugin {
  const staticDirs = ['js', 'img', 'banniang'];
  return {
    name: 'copy-legacy-static-dirs',
    apply: 'build' as const,
    closeBundle() {
      for (const dir of staticDirs) {
        const from = path.resolve(__dirname, dir);
        const to = path.resolve(__dirname, 'dist', dir);
        if (!fs.existsSync(from)) {
          continue;
        }
        fs.cpSync(from, to, { recursive: true, force: true });
      }
    }
  };
}

export default defineConfig({
  base: './',
  plugins: [vue(), copyLegacyStaticDirs()],
  server: {
    host: '0.0.0.0',
    port: 5173
  }
});
