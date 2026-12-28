import { releaseId, releaseRoot, validRelease } from './release';

type State = 'unknown' | 'saving' | 'ready' | 'unavailable';
const timeout = (ms: number) => new Promise<null>(r => setTimeout(() => r(null), ms));

/** Client-side coordinator. No profile storage access, no automatic page reload. */
export class OfflineSupport {
  private states = new Map<string, State>();
  private pending = new Map<string, Promise<boolean>>();
  private queue = Promise.resolve();
  private worker: Promise<ServiceWorkerRegistration | null> | null = null;
  private started = false;
  private checking = false;
  latest = '';
  constructor(private changed: () => void) {}
  get supported() { return validRelease(releaseId) && 'serviceWorker' in navigator; }
  state(group: string): State { return this.states.get(group) ?? 'unknown'; }

  private registration() {
    if (!this.supported) return Promise.resolve(null);
    if (!this.worker) {
      this.worker = navigator.serviceWorker.register(new URL('sw.js', releaseRoot()), {scope:releaseRoot().pathname})
        .then(async r => r.active ? r : await navigator.serviceWorker.ready)
        .catch(() => null);
    }
    return Promise.race([this.worker,timeout(12000)]);
  }
  private async ask(type: 'prepare'|'status', group: string, id=releaseId): Promise<boolean> {
    const reg = await this.registration();
    if (!reg?.active || !validRelease(id)) return false;
    return new Promise(resolve => {
      const ch = new MessageChannel();
      const done = (ok: boolean) => { clearTimeout(timer); ch.port1.close(); resolve(ok); };
      const timer = setTimeout(()=>done(false),type==='prepare'?180000:12000);
      ch.port1.onmessage = e => done(e.data?.ok===true);
      try {reg.active!.postMessage({type,group,release:id},[ch.port2]);} catch {done(false);}
    });
  }
  async status(group: string): Promise<boolean> {
    if(this.pending.has(group)) return false;
    const ok=await this.ask('status',group);
    // Don't overwrite a download state if it started during this check.
    if(!this.pending.has(group)){this.states.set(group,ok?'ready':'unavailable');this.changed();}
    return ok;
  }
  prepare(group: string): Promise<boolean> {
    const existing=this.pending.get(group); if(existing)return existing;
    this.states.set(group,'saving');
    const task=this.queue.then(()=>this.ask('prepare',group)).catch(()=>false);
    this.pending.set(group,task);
    this.queue=task.then(()=>undefined);
    void task.then(ok=>{this.pending.delete(group);this.states.set(group,ok?'ready':'unavailable');this.changed();});
    this.changed();
    return task;
  }
  async ready(groups: string[]): Promise<boolean> {
    if(!this.supported)return false;
    const results=await Promise.all(['shell',...groups].map(g=>this.status(g)));
    return results.every(Boolean);
  }
  async saveGroups(groups: string[]): Promise<boolean> {
    const results=await Promise.all(['shell',...groups].map(g=>this.prepare(g)));
    return results.every(Boolean);
  }
  start() {
    if (this.started||!this.supported) return;
    this.started=true;
    const refresh=async()=>{
      await this.checkUpdate();
      if(this.state('shell')!=='saving' && !await this.status('shell') && navigator.onLine) void this.prepare('shell');
    };
    void refresh();
    addEventListener('online',()=>void refresh());
    addEventListener('offline',()=>{this.latest='';this.changed();});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
    setInterval(()=>{if(!document.hidden)void this.checkUpdate();},60000);
  }
  async checkUpdate() {
    if(!this.supported||!navigator.onLine||this.checking)return;
    this.checking=true;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),8000);
    try {
      const r=await fetch(new URL('index.html',releaseRoot()),{cache:'no-store',signal:controller.signal});
      if(!r.ok)return;
      const doc=new DOMParser().parseFromString(await r.text(),'text/html');
      const id=doc.querySelector<HTMLMetaElement>('meta[name="ultraseek-release"]')?.content??'';
      this.latest=validRelease(id)&&id!==releaseId?id:'';
    } catch {this.latest='';}
    finally {clearTimeout(timer);this.checking=false;this.changed();}
  }
}
