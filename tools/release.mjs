/** After Vite, pin every relative resource to one immutable release directory.
 * The only mutable publication entry is dist/index.html; sw.js is generic. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync, rmSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const dist = resolve(process.argv[2] ?? 'dist');
const read = p => readFileSync(join(dist, p));
const json = p => JSON.parse(read(p));
const files = (dir, root = dist) => readdirSync(dir, { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? files(join(dir,e.name),root) : [relative(root,join(dir,e.name)).split(sep).join('/')]).sort();
if (existsSync(join(dist, 'releases'))) throw new Error('Already versioned; run Vite clean build first');
// A release test can rebuild from a prior release's unpacked source tree.
if (existsSync(join(dist,'packs'))) rmSync(join(dist,'packs'),{recursive:true});
const original = files(dist);
const known = new Set(original);
const hash = createHash('sha256');
for (const p of original) hash.update(p + '\0').update(createHash('sha256').update(read(p)).digest());
hash.update(readFileSync(new URL(import.meta.url)));
const boot = readFileSync(new URL('boot-inline.js', import.meta.url), 'utf8');
hash.update(boot);
const release = hash.digest('hex');
const themes = json('content/catalog/themes.json').themes.filter(t => t.status === 'published');
const base = new Set(original.filter(p => /^(assets\/|fonts\/|icons\/|img\/(ui|avatars|pets|maps|shop|board)\/|content\/catalog\/)/.test(p) && !p.endsWith('.txt')));
base.add('manifest.webmanifest'); base.add('privacy.html');
for (const t of themes) if (t.card) base.add(t.card);
for (const p of ['img/items/skola/kniha.webp','img/items/skola/peracnik.webp','img/items/skola/taska.webp','img/items/vianoce/hviezda.webp']) base.add(p);
const groups = {};
for (const t of themes) {
  const group = new Set();
  if (t.music) group.add(t.music);
  if (t.folder) {
    const th = 'content/themes/' + t.folder + '/theme.json', sc = 'content/themes/' + t.folder + '/scene.json';
    group.add(th); group.add(sc);
    const scene = json(sc), theme = json(th);
    group.add(scene.image);
    for (const it of scene.items) { group.add(it.cut.src); if (it.patch) group.add(it.patch.src); }
    // Voices are fetched only for a visited/explicitly saved theme, never en masse at boot.
    for (const it of theme.predmety) for (const path of Object.values(it.zvuk)) {
      for (const hlas of ['dievca','chlapec']) group.add(path.replace('{hlas}',hlas));
    }
  }
  groups[t.id] = Array.from(group).sort();
}
for (const p of [...base, ...Object.values(groups).flat()]) if (!known.has(p)) throw new Error('Missing declared resource: ' + p);
const html = read('index.html').toString('utf8');
if (!html.includes('<head>') || /<base\s/i.test(html)) throw new Error('Unexpected index head');
const prefix = './releases/' + release + '/';
let entry = html.replace('<head>', '<head>\n<meta name="ultraseek-release" content="' + release + '">')
  .replace(/((?:src|href)=['"])(?:\.\/)?((?:assets|img|fonts|icons)\/[^'"]+|manifest\.webmanifest)(['"])/g, (_,a,p,b)=>a+prefix+p+b);
// Vite's normal module tag would start fetching before the worker can take over.
// Re-versioning an already built entry (offline regression fixtures) preserves this bootstrap.
if (!entry.includes('id="boot-loading"')) {
  entry = entry
    .replace(/<script\b[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/, '<script type="application/json" data-boot-src="$1"></script>')
    .replace(/(<img\b[^>]*?\s)src=/g, '$1data-boot-src=')
    .replace(/(<link\b[^>]*?\s)href=/g, '$1data-boot-href=')
    .replace('<div id="fit">', '<div id="fit" style="visibility:hidden">')
    .replace('</body>', '<p id="boot-loading" role="status" style="position:fixed;inset:0;display:grid;place-items:center;background:#2F5597;color:white;font:700 22px system-ui;margin:0">UltraSeek…</p>\n<script>'+boot+'</script>\n</body>');
}
if (!entry.includes('data-boot-src=') || /<script\b[^>]*type="module"[^>]*src=/.test(entry)) throw new Error('Boot entry not deferred');
const target = join(dist, 'releases', release);
mkdirSync(target, {recursive:true});
for (const name of readdirSync(dist)) if (!['releases','sw.js','index.html'].includes(name)) renameSync(join(dist,name),join(target,name));
const manifest = JSON.parse(readFileSync(join(target,'manifest.webmanifest'),'utf8'));
manifest.start_url='../../'; manifest.scope='../../'; manifest.id='../../';
writeFileSync(join(target,'manifest.webmanifest'),JSON.stringify(manifest,null,2)+'\n');
writeFileSync(join(target,'entry.html'),entry);
// Bundle small artwork and offline voice recordings. Individual originals remain
// available for older workers, direct URLs, and partial range requests.
const packs = {};
const packed = new Set();
const maxPack = 1536 * 1024;
function makePacks(label, paths) {
  let chunks=[], members=[], size=0, seq=0;
  const flush=()=>{
    if(!members.length)return;
    const name='packs/'+label+'-'+(++seq)+'.bin';
    mkdirSync(join(target,'packs'),{recursive:true});
    writeFileSync(join(target,name),Buffer.concat(chunks));
    packs[name]=members;chunks=[];members=[];size=0;
  };
  for (const p of [...new Set(paths)].sort()) {
    if(packed.has(p))continue;
    const b=readFileSync(join(target,p));
    if(b.length>maxPack)continue;
    if(size+b.length>maxPack)flush();
    packed.add(p);members.push({path:p,offset:size,size:b.length});chunks.push(b);size+=b.length;
  }
  flush();
}
for(const category of ['ui','avatars','pets','cards','board','shop','items']){
  makePacks('shell-'+category,[...base].filter(p=>p.startsWith('img/'+category+'/')&&/\.(webp|png)$/.test(p)));
}
for(const [id,paths] of Object.entries(groups)){
  makePacks(id+'-art',paths.filter(p=>/^img\/(items|patches)\//.test(p)&&p.endsWith('.webp')));
  makePacks(id+'-voice',paths.filter(p=>p.startsWith('audio/')&&p.endsWith('.mp3')));
}
writeFileSync(join(target,'offline.json'),JSON.stringify({release,shell:[...base,'entry.html'].sort(),groups,packs},null,2)+'\n');
writeFileSync(join(dist,'index.html'),entry);
console.log('UltraSeek immutable release:',release,'shell:',base.size+1,'theme groups:',Object.keys(groups).length);
