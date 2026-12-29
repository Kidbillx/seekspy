import { defineConfig, type Plugin } from 'vite';
import { cpSync, existsSync, createReadStream, readFileSync, readdirSync, statSync } from 'node:fs';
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

/** Zoznam ID slov podľa tém priamo z obsahu, aby počty platili aj bez načítania všetkých tém. */
function wordIds(): Plugin {
  const id = 'virtual:word-ids', dir = resolve(__dirname, 'content/themes');
  return {
    name: 'ultraseek-word-ids',
    resolveId(x) { return x === id ? '\0' + id : undefined; },
    load(x) {
      if (x !== '\0' + id) return;
      const out: Record<string, string[]> = {};
      for (const d of readdirSync(dir).sort()) {
        const file = resolve(dir, d, 'theme.json');
        if (!existsSync(file)) continue;
        this.addWatchFile(file);
        const th = JSON.parse(readFileSync(file, 'utf8'));
        out[th.id] = th.predmety.map((i: { id: string }) => i.id);
      }
      return 'export default ' + JSON.stringify(out);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [repoDirs(), wordIds()],
  build: { chunkSizeWarningLimit: 2000 },
});
