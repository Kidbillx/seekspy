import { defineConfig, type Plugin } from 'vite';
import { cpSync, existsSync, createReadStream, statSync } from 'node:fs';
import { resolve, extname, normalize } from 'node:path';

/** Obsah, hlasy a hudba ležia v repe mimo public/. V dev režime sa servírujú, pri zostavení sa skopírujú. */
const DIRS = ['content', 'audio', 'music'];
const TYPES: Record<string, string> = { '.json': 'application/json', '.mp3': 'audio/mpeg', '.webp': 'image/webp' };

function repoDirs(): Plugin {
  return {
    name: 'ultraseek-repo-dirs',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = decodeURIComponent((req.url ?? '').split('?')[0]);
        const top = url.split('/')[1];
        if (!DIRS.includes(top)) return next();
        const file = normalize(resolve(__dirname, '.' + url));
        if (!file.startsWith(resolve(__dirname, top)) || !existsSync(file) || !statSync(file).isFile()) return next();
        res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
        createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      for (const d of DIRS) cpSync(resolve(__dirname, d), resolve(__dirname, 'dist', d), { recursive: true, filter: s => !s.endsWith('.md') && !s.endsWith('.csv') });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [repoDirs()],
  build: { chunkSizeWarningLimit: 2000 },
});
