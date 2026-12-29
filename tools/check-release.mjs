import assert from 'node:assert/strict';
import { readFileSync,existsSync,statSync,readdirSync } from 'node:fs';
import { resolve,join } from 'node:path';
const root=resolve(process.argv[2]??'dist'), entry=readFileSync(join(root,'index.html'),'utf8');
const id=entry.match(/<meta name="ultraseek-release" content="([a-f0-9]{64})">/)?.[1];
assert.ok(id,'expected immutable release ID');
const dir=join(root,'releases',id);
assert.equal(readFileSync(join(dir,'entry.html'),'utf8'),entry);
assert.ok(existsSync(join(root,'sw.js')));
const m=JSON.parse(readFileSync(join(dir,'offline.json'),'utf8'));
assert.equal(m.release,id);
for(const p of new Set([...m.shell,...Object.values(m.groups).flat()])) {
  assert.ok(statSync(join(dir,p)).isFile(),p);
}
assert.ok(!m.shell.some(p=>p.startsWith('audio/')),'voices must not be in base download');
const packed=new Set();
for(const [name,entries] of Object.entries(m.packs??{})){
  assert.match(name,/^packs\/[a-z0-9-]+\.bin$/);
  const bytes=readFileSync(join(dir,name));let offset=0;
  assert.ok(bytes.length<=1536*1024);
  for(const entry of entries){
    assert.equal(entry.offset,offset);assert.ok(entry.size>0);assert.ok(!packed.has(entry.path));packed.add(entry.path);
    assert.deepEqual(bytes.subarray(offset,offset+entry.size),readFileSync(join(dir,entry.path)),entry.path);
    offset+=entry.size;
  }
  assert.equal(bytes.length,offset);
}
if(m.packs){assert.equal([...packed].filter(p=>p.startsWith('audio/')).length,new Set(Object.values(m.groups).flat().filter(p=>p.startsWith('audio/'))).size);console.log('Packed resources:',packed.size,'in',Object.keys(m.packs).length,'packs');}

assert.ok(Object.keys(m.groups).length>0);
for(const p of entry.matchAll(/(?:src|href)=["']([^"'#]+)["']/g)){
  if(p[1].startsWith('./releases/'))assert.ok(existsSync(join(root,p[1])),p[1]);
  else assert.ok(!/^(?:\.\/)?(assets|img|fonts|icons)\//.test(p[1]),'unversioned '+p[1]);
}
const pwa=JSON.parse(readFileSync(join(dir,'manifest.webmanifest'),'utf8'));
assert.equal(pwa.scope,'../../');assert.equal(pwa.start_url,'../../');
assert.deepEqual(readdirSync(root).sort(),['index.html','releases','sw.js']);
console.log('Release checked:',id,Object.keys(m.groups).length,'theme groups',new Set(Object.values(m.groups).flat()).size,'theme files');
