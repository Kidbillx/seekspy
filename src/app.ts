import { gameHistory, watchGameFocus, keyboardScene } from './uiInteractions';
import { OfflineSupport } from './offline';
import { resource } from './release';
/** Ovládanie obrazoviek a priebehu hry. Pravidlá sú v src/logic, obrázok levelu v src/game. */
import { loadTheme, type Catalog, type Theme, type ThemeEntry, type ThemeItem } from './content';
import { atlasMap, paintAtlas } from './atlasMaps';
import { t, setLang, applyI18n, setAriaLabel, LANG_NAMES } from './i18n';
import { sfx, buzz, playMusic, sayWord, refreshVolumes, vol, setAudioHidden } from './audio';
import { SceneView } from './game/SceneView';
import { BoardView, PAGE_W, PAGE_H } from './game/BoardView';
import { planBoard, mainPage } from './logic/board';
import { LevelRun } from './logic/level';
import { hitTest } from './logic/hit';
import { sameWord } from './logic/ambiguity';
import { runTutorial } from './tutorial';
import { LearnScreens, art, pct } from './learnScreens';
import { addTime, markFound, markReview, percent } from './logic/learn';
import { TOTAL_WORDS } from './words';
import { checkNick } from './logic/nick';
import { bubbleTranslations } from './logic/wordcard';
import { shuffleAvoiding } from './logic/random';
import { pickForLevel } from './logic/difficulty';
import { mapPoints, smoothPath, decoPoints, mapHeight, mapScroll, MAP_REWARD_ABOVE } from './logic/levelmap';
import { UNLOCK_STARS, COINS_PER_STAR, itemCount, timeLimit, bubbleCount, LEVELS, MAGNIFIER_SECONDS, SPECIAL_ID } from './logic/rules';
const LOCK_SVG = '<svg class="lk" viewBox="0 0 24 28" aria-hidden="true"><path d="M6 12V8a6 6 0 0 1 12 0v4" fill="none" stroke="#0B1A3A" stroke-width="6" stroke-linecap="round"/><path d="M6 12V8a6 6 0 0 1 12 0v4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="2" y="11" width="20" height="15" rx="4" fill="#fff" stroke="#0B1A3A" stroke-width="2.5"/><circle cx="12" cy="17.5" r="2.4" fill="#0B1A3A"/><path d="M12 18v4" stroke="#0B1A3A" stroke-width="2.4" stroke-linecap="round"/></svg>';
import { applyResult, petsOf, unlockedLevel, themeStars, totalStars, completedThemes, specialOpen, dailyBonus, localDay } from './logic/progress';
import { HELP_ITEMS, buyHelp, COS_ITEMS, buyCos, toggleEquip, equippedKey, ownedDecos, owns, ROOM_GROUPS, STYLE_GROUPS, type Group } from './logic/shop';
import { downloadProfile, readImport } from './save/transfer';
import { LANGS, newProfile, saveProfile, saveSettings, wipe, type Lang, type Profile, type Settings, type KV, type MigrationCatalog } from './save/profile';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const STAR = '<svg class="s3"><use href="#st3"/></svg>', STAR_E = '<svg class="s3"><use href="#st3e"/></svg>';

interface Play {
  entry: ThemeEntry; theme: Theme; level: number;
  run: LevelRun; items: Map<string, ThemeItem>; timer: number; ended: boolean; training: boolean;
}

/** Obrázok produktu z obchodu: vlastná grafika, nezávisí od emoji písma prehliadača. */
const shopImg = (id: string) => `<img src="${resource(`img/shop/${id}.webp`)}" alt="" draggable="false">`;

export class App {
  private ph = $('ph');
  private view = new SceneView($('game'));
  private board = new BoardView($('board'), $('scene'));
  private play: Play | null = null;
  private screen: string | null = null;
  private armBack = gameHistory(() => this.goBack(), () => !!this.play || (this.screen !== null && this.screen !== 's-home' && (this.screen !== 's-profile' || !!this.profile)));
  private themeId = '';
  private cardObserver: IntersectionObserver | null = null;
  private draftNick = '';
  private draftAvatar = '';
  private levelStart: AbortController | null = null;
  private get startingLevel() { return this.levelStart !== null; }
  private tutorialStart: AbortController | null = null;
  private offline = new OfflineSupport(() => this.paintOffline());
  private themeCheck = 0;
  private learn: LearnScreens;
  /** Odkiaľ sa otvorila izba: z menu alebo z profilu. */
  private roomFrom = 's-home';
  private lastTick = 0;
  constructor(private cat: Catalog, private profile: Profile | null, private settings: Settings, private store: KV, private migrationCatalog: MigrationCatalog) {
    this.learn = new LearnScreens({
      profile: () => this.p, settings, save: () => this.save(), saveSet: () => this.saveSet(),
      screen: () => this.screen, show: id => this.show(id), themes: () => this.cat.themes.filter(e => !e.special),
      themeLabel: e => this.themeLabel(e), label: it => this.label(it), toast: m => this.toast(m), modalOpen: () => this.modalOpen(),
      avatar: () => ({ html: this.avImg(this.p.avatar), color: this.avatar(this.p.avatar).color }),
      petHtml: el => this.paintPet(el, 'peek'), fit: id => this.shrink(id),
      play: id => { this.themeId = id; this.show('s-levels'); },
    });
    this.sparkle();
    this.bind();
    this.fit();
    addEventListener('resize', () => this.fit());
    window.visualViewport?.addEventListener('resize', () => this.fit());
    this.watchInert();
    setAudioHidden(document.hidden);
    document.addEventListener('visibilitychange', () => {
      setAudioHidden(document.hidden);
      if (document.hidden) { this.pause(true, true); if (this.screen === 's-dict') this.learn.keepScroll(); this.save(); }
    });
    addEventListener('pagehide', () => { setAudioHidden(true); this.save(); });
    addEventListener('pageshow', () => setAudioHidden(document.hidden));
    if (profile) {
      setLang(profile.uiLang);
      $('hello').classList.remove('on');
      this.show('s-home');
      setTimeout(() => this.daily(), 600);
    } else {
      setLang(this.guessLang());
      this.renderHello();
    }
    applyI18n(this.ph);
    void document.fonts?.ready.then(() => { if (this.profile && this.screen) { this.shrink(this.screen); if (this.screen === 's-home') this.fitNick(); } });
    this.offline.start();
    this.paintOffline();
  }

  private offlineGroups(id: string): string[] {
    const entry=this.entry(id);
    return entry?.special && this.profile ? [id,...completedThemes(this.p.progress,this.regularThemes())] : [id];
  }
  private paintOffline() {
    const supported=this.offline.supported;
    const home=this.screen==='s-home'&&!this.play&&!this.startingLevel;
    const map=this.screen==='s-levels'&&!this.play&&!this.startingLevel&&!!this.themeId;
    const state=this.offline.state('shell');
    $('homeOffline').hidden=!supported||!home||(state==='unknown'&&!this.offline.latest);
    $('themeOffline').hidden=!supported||!map;
    if(!supported)return;
    $('homeOfflineText').textContent=state==='unknown'?'':t(state==='ready'?'offlineBaseReady':state==='saving'?'offlineSaving':'offlineBaseNotReady');
    $('retryOffline').hidden=state!=='unavailable'||!navigator.onLine;
    $('retryOffline').textContent=t('offlineRetry');
    const states=map?this.offlineGroups(this.themeId).map(g=>this.offline.state(g)):[];
    const ready=state==='ready'&&states.length>0&&states.every(s=>s==='ready');
    const saving=state==='saving'||states.includes('saving');
    $('themeOfflineText').textContent=t(ready?'offlineThemeReady':saving?'offlineSaving':'offlineThemeNotReady');
    $('themeOffline').title=$('themeOfflineText').textContent!;
    $('themeOffline').dataset.state=ready?'ready':saving?'saving':'notready';
    $('saveThemeOffline').hidden=ready||saving||!navigator.onLine;
    $('saveThemeOffline').textContent=t('offlineSaveTheme');
    $('saveThemeOffline').setAttribute('aria-label',t('offlineSaveTheme'));
    $('saveThemeOffline').title=t('offlineSaveTheme');
    for(const id of ['updateHome','updateMap']){
      $(id).hidden=!this.offline.latest||!navigator.onLine;
      $(id).textContent=t('updateGame');
      $(id).setAttribute('aria-label',t('updateGame')); $(id).title=t('updateGame');
    }
  }
  private async refreshThemeOffline() {
    if(!this.offline.supported||!this.themeId)return;
    const token=++this.themeCheck;
    const groups=this.offlineGroups(this.themeId);
    await this.offline.ready(groups);
    if(token===this.themeCheck)this.paintOffline();
  }
  private reloadUpdate() {
    // Update is opt-in and only from a safe screen; never interrupt a level or a profile edit.
    if(this.play||this.startingLevel||!['s-home','s-levels'].includes(this.screen??'')||!this.offline.latest||!navigator.onLine)return;
    this.save();this.saveSet();
    if(this.profileUnsaved||this.settingsUnsaved||this.backupUnsaved)return;
    location.reload();
  }

  /** Pri konflikte sa hra zastaví, profil už GuardedStore nezapíše. */
  suspendForSession() { this.pause(true, true); }

  /* ---------- pomocné ---------- */
  private get p(): Profile { return this.profile!; }
  private profileUnsaved = false;
  private backupUnsaved = false;
  private settingsUnsaved = false;
  private save() {
    if (!this.profile) return;
    const result = saveProfile(this.store, this.profile);
    this.profileUnsaved = !result.saved; this.backupUnsaved = result.saved && !result.backup;
    this.paintSaveWarning();
  }
  private saveSet() { this.settingsUnsaved = !saveSettings(this.store, this.settings); this.paintSaveWarning(); }

  /** Neúspešný zápis musí byť viditeľný a hráč si môže stiahnuť aj aktuálny neuložený stav. */
  private paintSaveWarning() {
    let el = document.getElementById('saveWarning');
    if (!(this.profileUnsaved || this.backupUnsaved || this.settingsUnsaved)) { el?.remove(); return; }
    if (!el) {
      el = document.createElement('aside'); el.id = 'saveWarning'; el.className = 'save-warning';
      const msg = document.createElement('p'); msg.setAttribute('role','status');msg.id='saveWarningText';
      const controls=document.createElement('div');
      const retry=document.createElement('button');retry.type='button';retry.id='retrySave';retry.onclick=()=>{this.save();this.saveSet();};
      const exp=document.createElement('button');exp.type='button';exp.id='exportUnsaved';exp.onclick=()=>{if(this.profile)downloadProfile(this.profile,this.settings);};
      controls.append(retry,exp);el.append(msg,controls);document.body.append(el);
    }
    $('saveWarningText').textContent = t(this.profileUnsaved ? 'saveFailed' : this.settingsUnsaved ? 'settingsSaveFailed' : 'backupSaveFailed');
    $('retrySave').textContent=t('retrySave');$('exportUnsaved').textContent=t('exportProgress');$('exportUnsaved').hidden=!this.profile;
  }
  private regularThemes() { return this.cat.themes.filter(e => !e.special).map(e => e.id); }
  private entry(id: string) { return this.cat.themes.find(e => e.id === id)!; }
  private petOf(id: string) { return this.cat.pets.find(p => p.id === id); }
  private avatar(id: string) { return this.cat.avatars.find(a => a.id === id) ?? this.cat.avatars[0]; }
  private avImg(id: string) { return `<img src="${this.avatar(id).image}" alt="" draggable="false">`; }
  private petImg(id: string) { const p = this.petOf(id); return p ? `<img src="${p.image}" alt="${esc(p.name)}" draggable="false">` : ''; }
  private label(it: ThemeItem) { const l = this.p.wordLang, w = it.name[l]; return l === 'sk' || l === 'en' ? w[0].toUpperCase() + w.slice(1) : w; }
  private themeLabel(e: ThemeEntry) { return e.name?.[this.p.uiLang] ?? this.themeNames[e.id]?.[this.p.uiLang] ?? e.id; }
  private themeNames: Record<string, Record<Lang, string>> = {};
  private forceTut = false;

  private guessLang(): Lang {
    // jazyk zvolený na webe ultraseek.eu sa prenesie do hry
    try { const w = localStorage.getItem('ultraseek-web-lang'); if (w && (LANGS as readonly string[]).includes(w)) return w as Lang; } catch { /* bez úložiska */ }
    const l = (navigator.language || 'sk').slice(0, 2) as Lang;
    return (LANGS as readonly string[]).includes(l) ? l : 'en';
  }

  private toastT = 0;
  /** Hláška zmizne po 3 s a pri zmene obrazovky (nezostáva cez zoznam vecí v leveli). */
  private toast(msg: string) {
    let el = this.ph.querySelector<HTMLElement>('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); this.ph.appendChild(el); }
    el.textContent = msg; el.classList.add('on');
    clearTimeout(this.toastT); this.toastT = window.setTimeout(() => this.hideToast(), 3000);
  }
  private hideToast() {
    clearTimeout(this.toastT);
    const el = this.ph.querySelector<HTMLElement>('.toast');
    if (el) { el.classList.remove('on'); el.textContent = ''; }
  }

  /** Na tablete a počítači sa telefón 390 × 844 zmestí do okna. Na mobile vyplní celú obrazovku a jeho veľkosť sa prispôsobí displeju. */
  private fit() {
    // Pri približení (pinch zoom) sa mierka nemení, aby sa dalo priblížiť; vizuálny viewport sa používa len pre klávesnicu.
    const vv = window.visualViewport, zoomed = !!vv && vv.scale > 1.01;
    const w = zoomed ? innerWidth : vv?.width ?? innerWidth, h = zoomed ? innerHeight : vv?.height ?? innerHeight;
    // Široké okno (počítač, tablet na šírku): scéna vľavo, slová a ukazovateľ vpravo.
    const wide = w >= 900 && h >= 500 && w / h >= 1.2;
    // Mobil a tablet na výšku: hra vyplní celý displej.
    // Mobil na šírku (napr. 812 × 375): scéna vľavo na celú výšku, ovládanie a slová vpravo, tlačidlá aspoň 44 px.
    const land = !wide && w > h * 1.2 && h < 600;
    const full = !wide && (land || w < 600 || h > w * 1.1), m = full || wide ? 0 : 24;
    let s: number, pw = 390, phh = 844;
    if (land) {
      s = Math.min(1.3, Math.max(1, h / 400)); pw = w / s; phh = h / s;
    } else if (wide) {
      s = Math.min((h - 24) / 700, (w - 24) / 900); pw = 900; phh = 700;
    } else if (full) {
      // Mierka podľa užšieho rozmeru, druhý rozmer sa natiahne po okraje displeja. Na tablete je mierka menšia, aby sa zmestilo viac obsahu.
      s = Math.min(w / 390, h / 700, w < 600 ? 9 : 1.2);
      pw = w / s; phh = h / s;
    } else s = Math.min((w - m) / 390, (h - 24) / 844);
    const layoutChanged = this.ph.classList.contains('wide') !== wide || this.ph.classList.contains('land') !== land;
    this.ph.classList.toggle('wide', wide);
    this.ph.classList.toggle('land', land);
    if (!land) this.ph.style.removeProperty('--scw');
    this.ph.style.setProperty('--s', String(s));
    this.ph.style.setProperty('--pw', pw + 'px');
    this.ph.style.setProperty('--phh', phh + 'px');
    // Jednotka nových obrazoviek: 1/390 šírky a 1/789 výšky predlohy, naležato a na počítači dva stĺpce.
    const u = land ? Math.min(pw / 740, phh / 372) : wide ? 1.14 : Math.min(pw / 390, phh / 789);
    this.ph.style.setProperty('--u', u.toFixed(4) + 'px');
    if (this.profile && this.screen) requestAnimationFrame(() => { if (this.screen) { this.shrink(this.screen); if (this.screen === 's-home') this.fitNick(); } });
    document.body.classList.toggle('full', full);
    document.body.classList.toggle('wide', wide);
    document.body.classList.toggle('land', land);
    this.paintLandscapeAdvice();
    if (this.play) {
      this.layoutScene(this.play.theme);
      if (this.wordCardItem && $('wcard').classList.contains('on')) {
        this.placeWordCard($('wcard'), this.wordCardItem);
        // Keep the new word readable when the player rotates the screen midway through its display.
        if (layoutChanged) { clearTimeout(this.wcT); this.wcT = window.setTimeout(() => this.hideWordCard(), 2200); }
      }
    }
    else if (this.screen === 's-levels' && (['halloween', 'vianoce', 'zvierata-a-farma', 'dovolenka-pri-mori', 'skola'].includes(this.themeId) || atlasMap(this.themeId))) this.renderLevels(true);
  }

  /** Jednorazová, neblokujúca rada iba na mape mobilu na šírku. */
  private paintLandscapeAdvice() {
    $('landscapeAdvice').hidden = this.screen !== 's-levels' || !this.ph.classList.contains('land') || this.settings.landscapeAdviceDismissed;
  }

  /* ---------- obrazovky ---------- */
  private show(id: string | null) {
    if (id && this.startingLevel) this.stopLevel();
    this.learn.leave(id);
    this.shownAt0 = performance.now();
    this.save();
    this.screen = id;
    this.paintLandscapeAdvice();
    if (id !== 's-home' && (id !== 's-profile' || this.profile)) this.armBack();
    if (id !== 's-themes') { this.cardObserver?.disconnect(); this.cardObserver = null; }
    this.hideToast();
    this.applyStyle();
    this.ph.querySelectorAll('.scr').forEach(n => n.classList.toggle('on', n.id === id));
    if (id) { this.pause(true, true); this.render(id); playMusic(this.entry(this.themeId || this.cat.themes[0].id).music); }
    this.paintOffline();
    if(id==='s-levels') {
      // Iba vybraná bežná téma: zdieľaný loadTheme sľub čaká aj pri okamžitom štarte levelu.
      // Chyba prednačítania sa ignoruje, pri kliknutí sa normálne zopakuje.
      const entry = this.entry(this.themeId);
      if (navigator.onLine && !entry.special && entry.folder) void loadTheme(entry).catch(() => {});
      void this.refreshThemeOffline();
    }
    if(id==='s-home')void this.offline.status('shell');
  }

  private shownAt0 = 0;
  private shopTab = 'help';

  private renderShop() {
    const p = this.p;
    $('shopCoins').textContent = String(p.progress.coins);
    $('stabs').querySelectorAll<HTMLElement>('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === this.shopTab)));
    const g = $('sgrid');
    if (this.shopTab !== 'help') { this.renderCos(g); return; }
    g.innerHTML = HELP_ITEMS.map(it => {
      const have = it.inv ? (p.inventory[it.inv] ?? 0) : 0;
      const poor = p.progress.coins < it.price;
      return `<div class="sitem${poor ? ' poor' : ''}">${have > 0 ? `<span class="own">${have}</span>` : ''}<span class="ic">${shopImg(it.id)}</span><b>${t('it_' + it.id)}</b><small>${t('itd_' + it.id)}</small><button class="btn buy" data-b="${it.id}"><svg class="s3"><use href="#coin3"/></svg>${it.price}</button></div>`;
    }).join('');
    g.querySelectorAll<HTMLElement>('[data-b]').forEach(b => b.onclick = () => {
      const id = b.dataset.b!, it = HELP_ITEMS.find(i => i.id === id)!;
      if (this.p.progress.coins < it.price) { sfx.tap(); this.toast(t('noCoins')); return; }
      this.askBuy(t('it_' + id), it.price, () => {
        if (buyHelp(this.p, id) === 'ok') { sfx.ok(); this.save(); this.renderShop(); this.toast(t('bought', { n: t('it_' + id) })); }
      });
    });
  }

  /** Zapne alebo vypne Hotovo a ukáže upozornenie pri nevhodnej prezývke alebo tvare „Meno Priezvisko“. */
  private nickCheck() {
    const r = checkNick(this.draftNick), w = $('nwarn');
    $<HTMLButtonElement>('profOk').disabled = r === 'short' || r === 'bad';
    w.hidden = r !== 'bad' && r !== 'realname';
    w.textContent = r === 'bad' ? t('nickBad') : r === 'realname' ? t('nickReal') : '';
  }

  private editing = false;
  private voiceBefore: Settings['voiceType'] | null = null;
  private buyBusy = false;
  /** Potvrdenie nákupu. Ochrana proti dvojkliku: kým je okno otvorené a ešte chvíľu po ňom sa ďalšie ťuknutia ignorujú. */
  private askBuy(name: string, price: number, onYes: () => void) {
    if (this.buyBusy) return;
    this.buyBusy = true; sfx.tap();
    $('cfT').textContent = t('buyAsk', { n: name, c: price });
    $('cfP').textContent = t('balance', { a: this.p.progress.coins, b: this.p.progress.coins - price });
    const dlg = $('confirm'); dlg.classList.add('on');
    const close = () => { dlg.classList.remove('on'); setTimeout(() => { this.buyBusy = false; }, 500); };
    $('cfYes').onclick = () => { $('cfYes').onclick = null; $('cfNo').onclick = null; close(); onYes(); };
    $('cfNo').onclick = () => { $('cfYes').onclick = null; $('cfNo').onclick = null; sfx.tap(); close(); };
  }

  private shopGroupName: Record<Group, string> = { deco: 'gDeco', acc: 'gAcc', frame: 'gFrame', bub: 'gBub', snd: 'gSnd', conf: 'gConf' };

  private renderCos(g: HTMLElement) {
    const p = this.p;
    const groups = this.shopTab === 'room' ? ROOM_GROUPS : STYLE_GROUPS;
    g.innerHTML = groups.map(gr => `<h4>${t(this.shopGroupName[gr])}</h4>` + COS_ITEMS.filter(i => i.group === gr).map(it => {
      const has = owns(p, it.id), on = p.equipped[gr] === it.id && gr !== 'deco';
      const btn = !has ? `<button class="btn buy" data-c="${it.id}"><svg class="s3"><use href="#coin3"/></svg>${it.price}</button>`
        : gr === 'deco' ? `<button class="btn buy on" disabled>✓ ${t('owned')}</button>`
        : `<button class="btn buy ${on ? 'on' : 'use'}" data-u="${it.id}">${on ? t('using') : t('use')}</button>`;
      return `<div class="sitem${!has && p.progress.coins < it.price ? ' poor' : ''}">${has ? '<span class="own">✓</span>' : ''}<span class="ic">${shopImg(it.id)}</span><b>${t('it_' + it.id)}</b>${btn}</div>`;
    }).join('')).join('');
    g.querySelectorAll<HTMLElement>('[data-c]').forEach(b => b.onclick = () => {
      const id = b.dataset.c!, it = COS_ITEMS.find(i => i.id === id)!;
      if (this.p.progress.coins < it.price) { sfx.tap(); this.toast(t('noCoins')); return; }
      this.askBuy(t('it_' + id), it.price, () => {
        if (buyCos(this.p, id) === 'ok') { sfx.ok(); this.save(); this.applyStyle(); this.renderShop(); this.toast(t('bought', { n: t('it_' + id) })); }
      });
    });
    g.querySelectorAll<HTMLElement>('[data-u]').forEach(b => b.onclick = () => { if (toggleEquip(this.p, b.dataset.u!)) { sfx.tap(); this.save(); this.applyStyle(); this.renderShop(); } });
  }

  private applyStyle() {
    if (!this.profile) return;
    const p = this.p;
    this.ph.classList.remove('bub-green', 'bub-purple', 'bub-pink');
    const bub = equippedKey(p, 'bub'); if (bub) this.ph.classList.add('bub-' + bub);
    const av = document.getElementById('meAv');
    if (av) { av.classList.remove('fr-gold', 'fr-rainbow', 'fr-chalk'); const f = equippedKey(p, 'frame'); if (f) av.classList.add('fr-' + f); }
  }

  private confetti(force = false) {
    const kind = equippedKey(this.p, 'conf');
    const cols = ['#FF6B8B', '#FFC21A', '#4CC764', '#3A95F0', '#B07CFF'];
    const sym = kind === 'hearts' ? ['💖', '💗', '💕'] : kind === 'stars' ? ['⭐', '✨', '🌟'] : null;
    const box = document.createElement('div'); box.className = 'confetti';
    const n = kind || force ? 40 : 0;
    box.innerHTML = Array.from({ length: n }, () => {
      const st = `left:${Math.random() * 100}%;animation-duration:${2 + Math.random() * 2}s;animation-delay:${Math.random() * 0.8}s`;
      return sym ? `<i style="${st};width:auto;height:auto;background:none;font-size:${16 + Math.random() * 14}px">${sym[Math.floor(Math.random() * sym.length)]}</i>`
        : `<i style="${st};background:${cols[Math.floor(Math.random() * cols.length)]}"></i>`;
    }).join('');
    this.ph.appendChild(box); setTimeout(() => box.remove(), 5000);
  }

  private renderRoom() {
    const p = this.p;
    const slots = ['left:6%;top:6%', 'right:6%;top:6%', 'left:3%;top:46%', 'right:3%;top:46%', 'left:18%;top:72%', 'right:18%;top:72%', 'left:12%;top:26%', 'right:12%;top:26%'];
    $('deco').innerHTML = ownedDecos(p).map((d, i) => `<span style="${slots[i % slots.length]}">${shopImg(d.id)}</span>`).join('');
    const pet = this.petOf(p.pet);
    $('roomPet').innerHTML = this.petImg(p.pet);
    $('roomName').textContent = pet?.name ?? '';
    $('say2').textContent = t('hi', { n: p.nick });
    const acc = COS_ITEMS.find(i => i.id === p.equipped.acc && owns(p, i.id));
    const ra = $('roomAcc'); ra.className = 'acc' + (acc ? ' ac-' + acc.key : ''); ra.innerHTML = acc ? shopImg(acc.id) : '';
    $('pgrid').innerHTML = this.cat.pets.map(pt => {
      const got = p.progress.pets.includes(pt.id) || pt.id === p.pet;
      return `<div class="pc${got ? '' : ' locked'}"><button class="av" data-pet="${pt.id}" aria-label="${esc(pt.name)}" aria-pressed="${pt.id === p.pet}" ${got ? '' : 'disabled'} style="background:${pt.id === p.pet ? '#FFE27A' : '#9CC4F5'}">${this.petImg(pt.id)}</button></div>`;
    }).join('');
    $('pgrid').querySelectorAll<HTMLElement>('[data-pet]').forEach(b => b.onclick = () => { sfx.ok(); this.p.pet = b.dataset.pet!; this.save(); this.renderRoom(); });
  }

  private render(id: string) {
    applyI18n(this.ph);
    if (id === 's-profile') {
      const nick = $<HTMLInputElement>('nick');
      nick.value = this.draftNick;
      const avs = [...this.cat.avatars].sort((a, b) => (a.voice === b.voice ? 0 : a.voice === 'dievca' ? -1 : 1));
      $('avs').innerHTML = avs.map(a => `<button class="av" data-a="${a.id}" data-v="${a.voice}" style="background:${a.color}" aria-label="${t('avN_' + a.name)}" aria-pressed="${a.id === this.draftAvatar}">${this.avImg(a.id)}</button>`).join('');
      this.nickCheck();
      $('profBack').hidden = !this.profile;
      $('exportProgress').hidden = !this.profile;
    }
    if (id === 's-me') this.renderMe();
    if (id.startsWith('s-') && ['s-dict', 's-word', 's-parents', 's-review', 's-practice'].includes(id)) this.learn.render(id);
    if (id === 's-home') {
      const a = this.avatar(this.p.avatar);
      $('meAv').innerHTML = this.avImg(a.id); $('meAv').style.setProperty('--av', a.color);
      $('meNick').textContent = this.p.nick;
      setAriaLabel($('meBtn'), 'ariaProfileNamed', { n: this.p.nick });
      $('meStars').lastChild!.textContent = String(totalStars(this.p.progress));
      $('hCoins').textContent = String(this.p.progress.coins);
      $('lupyN').textContent = String(this.p.progress.magnifiers);
      setAriaLabel($('meStars'), 'starsN', { n: totalStars(this.p.progress) }); setAriaLabel($('meCoins'), 'coinsN', { n: this.p.progress.coins });
      this.paintPet($('homePet'), 'reindeer');
      const say = $('say'), longest = Math.max(...t('hiShort', { n: this.p.nick }).split(' ').map(w => w.length));
      say.textContent = t('hiShort', { n: this.p.nick }); say.classList.toggle('l', longest > 8); say.classList.toggle('xl', longest > 10);
      $('dictN').textContent = t('wordsOf', { n: this.learn.found, m: TOTAL_WORDS });
      this.fitNick();
    }
    this.shrink(id);
    if (id === 's-shop') this.renderShop();
    if (id === 's-room') this.renderRoom();
    if (id === 's-themes') this.renderThemes();
    if (id === 's-levels') this.renderLevels();
  }

  /** Na nových obrazovkách má Tinko kresbu z predlohy, ostatní maznáčikovia svoj herný obrázok. */
  private paintPet(el: HTMLElement, pose: 'reindeer' | 'peek' | 'rhead') {
    const tinko = this.p.pet === 'pet-tinko';
    el.classList.toggle('own', !tinko);
    el.innerHTML = tinko ? `<img src="${art(pose)}" alt="" draggable="false">` : this.petImg(this.p.pet);
  }
  private renderMe() {
    const p = this.p, a = this.avatar(p.avatar), n = this.learn.found, v = percent(n, TOTAL_WORDS), st = totalStars(p.progress);
    $('pAv').innerHTML = this.avImg(a.id); $('pAv').style.setProperty('--av', a.color);
    $('pNick').textContent = p.nick; $('pEdit').setAttribute('aria-label', `${p.nick}. ${t('editProfile')}`);
    $('pStars').textContent = t('starsN', { n: st }); $('pCoins').textContent = t('coinsN', { n: p.progress.coins });
    this.paintPet($('pPetHead'), 'rhead');
    $('pFound').textContent = `${n} / ${TOTAL_WORDS}`; $('pBar').style.width = v + '%'; $('pPct').textContent = pct(v);
    this.fitText($('pNick'), 39);
  }
  /** Iskry na pozadí podľa predlôh (x, y v %, veľkosť). Sú len ozdoba. */
  private sparkle() {
    const at: Record<string, number[][]> = {
      's-home': [[6.5, 18.5, 18], [14, 23, 18], [92.5, 22.3, 26], [11.5, 30.3, 32], [7, 33.2, 13], [15.5, 41, 18], [75, 40.2, 28], [84, 38, 14], [67, 43.200, 13]],
      's-me': [[23, 11.500, 22], [16, 16.300, 34], [11, 19.600, 14], [83.500, 13.200, 24], [78, 16.700, 14], [84, 24.900, 34], [17.500, 27.300, 18], [77, 28.800, 14]],
      's-dict': [[15, 14.300, 30], [71, 9.700, 18], [82, 16.500, 26], [11.500, 10.800, 8], [66.500, 12.100, 8], [87.500, 11.800, 8]],
      's-word': [[14.500, 13.700, 32], [23, 10.700, 14], [83, 15.500, 18], [85.500, 25.500, 36], [12.500, 30, 28], [89, 29.700, 9]],
      's-parents': [[11, 12, 22], [6, 13.200, 8], [87, 11.800, 18], [92, 13.500, 16]],
      's-practice': [[8, 14, 20], [90, 12, 24], [93, 20, 12]], 's-review': [[10, 11, 14], [90, 10.500, 18]],
    };
    for (const [id, list] of Object.entries(at)) $(id).insertAdjacentHTML('afterbegin', `<div class="spks" aria-hidden="true">${list.map(([x, y, z], i) => `<svg style="left:${x}%;top:${y}%;--z:${z};animation-delay:${(i % 5) * 0.7}s"><use href="#i-spark"/></svg>`).join('')}</div>`);
  }

  /** Dlhšie preklady sa zmenšia tak, aby sa zmestili na jeden riadok. */
  private shrink(id: string) {
    this.ph.querySelectorAll<HTMLElement>(`#${id} :is(.ph3 h3,.gbtn>span,.gbtn .tx b,.gbtn .tx small,.tile>span,.duo .cardw>b,.sel b,.gcard h4,.gcard p,.stat small,.stat b,.rth h4,.rname b,.rrow b)`).forEach(el => {
      el.style.fontSize = '';
      if (el.scrollWidth > el.clientWidth + 1) el.style.fontSize = Math.max(9, parseFloat(getComputedStyle(el).fontSize) * el.clientWidth / el.scrollWidth * 0.97) + 'px';
    });
    // Slovo so členom ostane na jednom riadku, kým je dobre čitateľné; dlhšie sa zalomí.
    this.ph.querySelectorAll<HTMLElement>(`#${id} .wrow b`).forEach(el => {
      el.style.fontSize = ''; el.style.whiteSpace = 'nowrap';
      const k = el.clientWidth / el.scrollWidth;
      if (k < 0.62) el.style.whiteSpace = ''; else if (k < 1) el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * k * 0.97 + 'px';
    });
  }

  private fitText(b: HTMLElement, max: number) {
    let f = max; const set = () => { b.style.fontSize = `calc(${f} * var(--u))`; };
    set(); while (b.scrollWidth > b.clientWidth + 1 && f > 11) { f--; set(); }
  }
  private fitNick() { this.fitText($('meNick'), 27); }

  private renderHello() {
    $('hlangs').innerHTML = LANGS.map(k => `<button class="btn pill hl" data-u="${k}">${LANG_NAMES[k]}</button>`).join('');
    $('hello').classList.add('on');
  }

  private renderThemes() {
    const regular = this.regularThemes(), done = completedThemes(this.p.progress, regular).length;
    this.cardObserver?.disconnect();
    $('tgrid').innerHTML = this.cat.themes.map(e => {
      const locked = !!e.special && !specialOpen(this.p.progress, regular);
      const stars = themeStars(this.p.progress, e.id).reduce((a, b) => a + b, 0);
      return `<button class="tc img${locked ? ' locked' : ''}" data-t="${e.id}" style="background:linear-gradient(150deg,${e.colors[0]},${e.colors[1]})">
        <span class="ti">${e.icon}</span><span class="tn">${esc(this.themeLabel(e))}</span>
        ${locked ? `<small class="splock">${t('spNeed', { n: done })}</small>` : `<small>${STAR} ${stars}/${LEVELS * 3}</small>`}</button>`;
    }).join('');
    // Karty používajú celé obrázky scén; mimo zobrazenej časti nesmú blokovať načítanie levelu.
    const cards = [...$('tgrid').querySelectorAll<HTMLElement>('[data-t]')];
    const paint = (card: HTMLElement) => {
      const entry = this.entry(card.dataset.t!);
      card.style.background = `url(${entry.card}) center 38%/cover,linear-gradient(150deg,${entry.colors[0]},${entry.colors[1]})`;
    };
    if (typeof IntersectionObserver !== 'undefined') {
      this.cardObserver = new IntersectionObserver((entries, observer) => {
        if (this.screen !== 's-themes' || observer !== this.cardObserver) return;
        for (const e of entries) if (e.isIntersecting) {
          paint(e.target as HTMLElement); observer.unobserve(e.target);
        }
      }, { root: $('tscroll'), rootMargin: '120px 0px' });
      cards.forEach(card => this.cardObserver!.observe(card));
    } else cards.forEach(paint);
    $('thint').textContent = t('themesHint', { n: this.cat.themes.length });
    requestAnimationFrame(() => this.moreThemes());
  }

  /** Šípka „Ďalšie témy“ sa ukazuje, kým je pod zoznamom ešte niečo, čo sa dá posunúť. */
  private moreThemes() {
    const sc = $('tscroll');
    $('tmore').hidden = sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 8;
  }

  /** Posledný level, ktorý mapa témy ukázala odomknutý: z neho sa maznáčik po návrate pohne k novému. */
  private mapCur: Record<string, number> = {};
  private mapTok = 0;

  private renderLevels(final = false) {
    const e = this.entry(this.themeId), stars = themeStars(this.p.progress, e.id), cur = unlockedLevel(this.p.progress, e.id);
    const el = $('path'), W = el.clientWidth || 390, H = mapHeight(LEVELS, el.clientHeight || 700), m = e.map;
    const halloween = e.id === 'halloween';
    const christmas = e.id === 'vianoce', farm = e.id === 'zvierata-a-farma';
    const seaside = e.id === 'dovolenka-pri-mori';
    const atlas = atlasMap(e.id);
    paintAtlas($('s-levels'), atlas, 'atlas-map');
    const school = e.id === 'skola';
    const illustrated = halloween || christmas || seaside || farm || school || !!atlas;
    $('s-levels').classList.toggle('halloween-map', halloween);
    $('s-levels').classList.toggle('christmas-map', christmas);
    $('s-levels').classList.toggle('school-map', school);
    $('s-levels').classList.toggle('seaside-map', seaside);
    $('s-levels').classList.toggle('farm-map', farm);
    const tok = ++this.mapTok, keep = final ? el.scrollTop : -1;
    const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shown = final || calm ? cur : Math.min(cur, this.mapCur[e.id] ?? cur); // levely odomknuté na obrazovke
    this.mapCur[e.id] = cur;
    $('lvTitle').textContent = this.themeLabel(e);
    $('lvHint').textContent = cur < LEVELS ? t('need3', { n: cur + 1, s: UNLOCK_STARS, m: cur }) : '';
    $('lvStars').innerHTML = `${STAR} ${stars.reduce((a, b) => a + b, 0)}/${LEVELS * 3}`;
    const pts = mapPoints(LEVELS, atlas ? { ...m, layout: atlas.layout } : m, W, H), sand = m?.sand ?? '#F6D58E', water = m?.water ?? [e.colors[0], e.colors[1]];
    const d = smoothPath(pts), pc = atlas?.trail ?? m?.path ?? '#B98A4E';
    const petId = e.special ? (this.p.progress.specialWins < (e.pets?.length ?? 0) ? e.pets![this.p.progress.specialWins] : null) : e.pet;
    const got = !e.special && stars[LEVELS - 1] >= 3;
    const land = illustrated
      // Obraz je za celou mapou; cesta zostáva vektorová a sleduje skutočné body levelov.
      ? `<path class="hw-route" d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
      : `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="150" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${sand}" stroke-width="124" stroke-linecap="round" stroke-linejoin="round"/>` +
      pts.map(([x, y]) => `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="104" ry="82" fill="#fff" fill-opacity=".45"/><ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="92" ry="70" fill="${sand}"/>`).join('');
    const trail = `<path d="${d}" fill="none" stroke="${pc}" ${illustrated ? 'stroke-width="7" stroke-dasharray="7 12"' : 'stroke-width="9" stroke-dasharray="2 17"'} stroke-linecap="round" stroke-linejoin="round"/>` +
      `<mask id="trm" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><path id="trmp" d="${d}" fill="none" stroke="#fff" stroke-width="40" stroke-linecap="round" stroke-dasharray="0 99999"/></mask>` +
      `<path id="trdone" d="${d}" fill="none" stroke="#FFD21F" ${illustrated ? 'stroke-width="10" stroke-dasharray="8 11"' : 'stroke-width="13" stroke-dasharray="2 17"'} stroke-linecap="round" stroke-linejoin="round" mask="url(#trm)" style="filter:drop-shadow(0 0 3px #fff) drop-shadow(0 1px 1px rgba(120,70,0,.6))"/>`;
    const deco = illustrated ? '' : decoPoints(m?.deco ?? [], pts, W, H).map(([em, x, y, sz]) => `<span class="dc" aria-hidden="true" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;font-size:${sz}px">${em}</span>`).join('');
    const [tx, ty] = pts[LEVELS - 1], side = tx > W / 2 ? -1 : 1;
    const pet = petId ? this.petOf(petId) : null;
    const signX = Math.max(96, Math.min(W - 96, tx));
    const allAtlasPets = !!atlas && !!e.special && !pet && !!e.pets?.length;
    const finished = allAtlasPets ? `<div class="sign atlas-all-pets" style="left:${signX}px;top:${ty - MAP_REWARD_ABOVE}px"><span>${esc(t('atlasAllPets'))}</span><div>${e.pets!.map(id => this.petImg(id)).join('')}</div></div>` : '';
    const reward = pet ? `<div class="rwsil${got ? ' got' : ''}" aria-hidden="true" style="left:${Math.max(56, Math.min(W - 56, tx + side * 100))}px;top:${ty - 14}px">${this.petImg(petId!)}${got ? '' : '<b>?</b>'}</div>` +
      `<div class="sign" style="left:${signX}px;top:${ty - MAP_REWARD_ABOVE}px"><span>${got ? esc(t('rwGot', { p: pet.name })) : esc(t('rwSign'))}</span></div>` : finished;
    const nodes = pts.map(([x, y], i) => {
      const n = i + 1, lock = n > shown;
      return `<button class="btn node${lock ? ' locked' : ''}${n === shown ? ' cur' : ''}" data-n="${n}" style="left:${x.toFixed(0)}px;top:${y.toFixed(0)}px" title="${t('items', { n: itemCount(n, !!e.special) })}" aria-label="${t('ariaLevel', { n })}${lock ? ', ' + t('ariaLockedNeed', { s: UNLOCK_STARS, m: n - 1 }) : stars[i] ? ', ' + t('ariaStars', { n: stars[i] }) : ''}"${lock ? ' aria-disabled="true"' : ''}>${n}${lock ? `<span class="lkb">${LOCK_SVG}</span>` : ''}${lock ? '' : `<span class="ns">${[1, 2, 3].map(k => (k <= stars[i] ? STAR : STAR_E)).join('')}</span>`}</button>`;
    }).join('');
    const rest = (i: number) => [pts[i][0] + (pts[i][0] > W / 2 ? -56 : 56), pts[i][1] + 30];
    const [px, py] = rest(shown - 1);
    // Pri cieli odmena nesmie byť zakrytá vlastným maznáčikom.
    const hideCompanion = shown === LEVELS && !!pet;
    el.innerHTML = `<div class="mapw" style="height:${H}px${illustrated ? '' : `;background:linear-gradient(${water[0]},${water[1]})`}"><svg class="rd" viewBox="0 0 ${W} ${H}">${land}${trail}</svg>${deco}${reward}${nodes}<div class="mpetw" id="mpetw"${hideCompanion ? ' hidden' : ''} style="left:${px}px;top:${py}px"><span class="pp">${this.petImg(this.p.pet)}</span></div></div>`;
    const lv = $('lvPlay'); lv.textContent = t('playLevel', { n: shown }); lv.dataset.n = String(shown);
    el.scrollTop = keep >= 0 ? keep : mapScroll(pts.map(q => q[1]), shown, el.clientHeight, H);

    // dĺžky cesty po jednotlivé levely (cesta ide presne cez ich stredy)
    const base = el.querySelector<SVGPathElement>('#trdone'), mask = el.querySelector<SVGPathElement>('#trmp');
    if (!base || !mask || typeof base.getTotalLength !== 'function') return;
    const L = base.getTotalLength(), lens: number[] = []; let at = 0;
    for (const [x, y] of pts) {
      let best = Infinity, bl = at;
      for (let l = at; l <= L; l += 3) { const q = base.getPointAtLength(l), dd = (q.x - x) ** 2 + (q.y - y) ** 2; if (dd < best) { best = dd; bl = l; } else if (dd > best + 4000) break; }
      lens.push(bl); at = bl;
    }
    const show = (len: number) => mask.setAttribute('stroke-dasharray', `${len.toFixed(1)} ${L + 100}`);
    show(shown > 1 ? lens[shown - 1] : 0);
    if (shown >= cur) return;

    // maznáčik prejde po ceste k novému levelu a ten sa odomkne
    const petEl = $('mpetw'), hop = petEl.firstElementChild as HTMLElement;
    const la = lens[shown - 1], lb = lens[cur - 1], dur = Math.min(2600, Math.max(1100, (lb - la) * 7));
    const alive = () => tok === this.mapTok && petEl.isConnected;
    petEl.classList.add('walk');
    let t0 = 0;
    const step = (now: number) => {
      if (!alive()) return;
      t0 ||= now;
      const k = Math.min(1, (now - t0) / dur), ez = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, len = la + (lb - la) * ez;
      const q = base.getPointAtLength(len);
      petEl.style.left = `${q.x}px`; petEl.style.top = `${q.y + 12}px`;
      hop.style.transform = `translateY(${(-Math.abs(Math.sin(len / 13)) * 9).toFixed(1)}px)`;
      show(len);
      el.scrollTop = Math.max(0, q.y - el.clientHeight * 0.55);
      if (k < 1) { requestAnimationFrame(step); return; }
      const [rx, ry] = rest(cur - 1);
      hop.style.transform = ''; petEl.classList.remove('walk'); petEl.style.left = `${rx}px`; petEl.style.top = `${ry}px`;
      if (cur >= LEVELS - 1) el.scrollTop = mapScroll(pts.map(q => q[1]), cur, el.clientHeight, H);
      setTimeout(() => {
        if (!alive()) return;
        this.renderLevels(true);
        const nd = $('path').querySelector<HTMLElement>(`.node[data-n="${cur}"]`);
        nd?.classList.add('pop'); sfx.ok();
      }, 360);
    };
    setTimeout(() => { if (alive()) requestAnimationFrame(step); }, 650);
  }

  /* ---------- level ---------- */
  private async startLevel(themeId: string, level: number, training = this.settings.training) {
    // A restart while the intro/assets are loading supersedes the old attempt.
    // Repeated clicks on a map while the same theme is still loading stay coalesced.
    if (this.startingLevel && !this.play) return;
    this.stopLevel();
    const startup = new AbortController();
    this.levelStart = startup;
    this.themeId = themeId;
    this.paintOffline();
    try {
      if (!navigator.onLine && this.offline.supported && !await this.offline.ready(this.offlineGroups(themeId))) {
        if (!startup.signal.aborted) this.levelFailed('offlineNeed');
        return;
      }
      if (!startup.signal.aborted) await this.startLevelInner(themeId, level, training, startup.signal);
    } finally {
      // A stale promise must never clear the newer attempt's startup flag.
      if (this.levelStart === startup) { this.levelStart = null; this.paintOffline(); }
    }
  }
  private levelFailed(message: string) {
    // Ďalší level sa spúšťa z okna výsledku; pri zlyhaní nesmie zostať visieť nad mapou.
    $('over').classList.remove('on');
    this.stopLevel();
    this.show('s-levels');
    this.toast(t(message));
  }
  private async startLevelInner(themeId: string, level: number, training: boolean, signal: AbortSignal) {
    this.clearWordCard();
    const entry = this.entry(themeId);
    const special = !!entry.special;
    if (special && !specialOpen(this.p.progress, this.regularThemes())) { this.levelFailed('soon'); return; }
    let theme: Theme;
    try { theme = special ? await this.specialTheme(entry) : await loadTheme(entry); }
    catch { if (!signal.aborted) this.levelFailed('offlineNeed'); return; }
    if (signal.aborted) return;
    this.themeNames[entry.id] = theme.name;
    const n = Math.min(theme.items.length, itemCount(level, special));
    const key = `${themeId}:${level}`;
    let chosen = pickForLevel(theme.items, theme.items.map(i => i.level ?? 0.5), level, n);
    let plan: ReturnType<typeof planBoard<ThemeItem>> | null = null;
    if (special) { plan = planBoard(chosen, theme.items); chosen = plan.items; }
    const bub = bubbleCount(level, special);
    const order = special ? chosen : shuffleAvoiding(chosen, i => i.id, this.p.lastFirst[key], bub);
    if (!special) this.p.lastFirst[key] = order.slice(0, bub).map(i => i.id);
    const inv = this.p.inventory;
    const run = new LevelRun({ items: order.map(i => i.id), bubbles: bub, timeLimit: timeLimit(level, special), untimed: training, special,
      pageOf: plan?.pageOf, startPage: plan ? mainPage(plan.pages) : undefined,
      shield: !training && (inv.shield ?? 0) > 0, extraTime: !training && (inv.time ?? 0) > 0, magnifier: training || this.p.progress.magnifiers > 0 });
    const play: Play = { entry, theme, level, run, items: new Map(order.map(i => [i.id, i])), timer: 0, ended: false, training };
    this.play = play;
    this.show(null);
    playMusic(entry.music);
    this.ph.classList.toggle('sp', special);
    this.ph.classList.toggle('sp-many', special && bub >= 5);
    this.ph.classList.toggle('halloween-play', entry.id === 'halloween');
    this.paintLevelTitle();
    $('over').classList.remove('on');
    $('prog').innerHTML = order.map(() => '<i></i>').join('');
    $('timer').classList.remove('low');
    $('tplus').classList.remove('on');
    $('shb').classList.toggle('on', !training && (inv.shield ?? 0) > 0); $('shb').classList.remove('used');
    this.paintMag();
    $('coins').textContent = String(this.p.progress.coins);
    this.drawPills();
    this.paintTime();
    this.paintCount();
    // Až po mincách, názve a slovách: ich šírka môže zalomiť hornú lištu a posunúť obrázok aj zoznam.
    this.layoutScene(theme);
    this.clearWordCard();
    this.ph.classList.add('paused');
    this.setLoading(true);
    try { if (plan) {
      await this.board.show(order, plan.pageOf, plan.pages, mainPage(plan.pages), plan.bigOnBoard, {
        onTap: (id, x, y) => { if (this.play === play) this.boardTap(id, x, y); },
        onPage: p => { if (this.play === play) { play.run.setPage(p); this.drawPills(); } },
      });
      if (this.play === play) this.board.fit();
    } else await this.view.show(theme, order, (x, y) => { if (this.play === play) this.tapAt(x, y); });
    } catch { if (!signal.aborted && this.play === play) this.levelFailed('offlineNeed'); return; }
    if (signal.aborted || this.play !== play) return;
    this.setLoading(false);
    this.ph.classList.toggle('paused', this.modalOpen() || document.hidden);
    const intro = $('intro');
    intro.innerHTML = `<span>${t('findN', { n: order.length })}<small>⏱ ${training ? '∞' : timeLimit(level, special) + ' s'}</small></span>`;
    intro.classList.remove('on'); void intro.offsetWidth; intro.classList.add('on');
    this.ph.classList.add('introing');
    await this.introDelay(signal); // čas stojí až do zmiznutia hlášky
    if (signal.aborted || this.play !== play) return;
    intro.classList.remove('on'); this.ph.classList.remove('introing');
    if (!this.p.tutorialDone || this.forceTut) {
      await this.waitForTutorial(signal);
      if (signal.aborted || this.play !== play) return;
      this.forceTut = false;
      this.ph.classList.remove('paused'); // pozadie návodu, čas ešte nezačal
      await this.tutorial(signal);
      if (signal.aborted || this.play !== play) return;
    }
    run.start(performance.now()); this.lastTick = performance.now();
    if (this.ph.classList.contains('paused') || this.screen || this.modalOpen() || document.hidden) {
      run.pause(performance.now()); this.ph.classList.add('paused');
    }
    play.timer = window.setInterval(() => this.tick(), 200);
    this.save();
    // Only the regular theme actually played; the special challenge can be saved explicitly.
    if(!special&&navigator.onLine&&this.offline.supported&&this.offline.state(themeId)!=='ready')void this.offline.prepare(themeId);
  }

  private loadT = 0;
  /** Kým sa sťahuje obrázok, hráč vidí načítavanie, nie pauzu. Hra sa v tom čase nedá odpauzovať. */
  private setLoading(on: boolean) {
    clearTimeout(this.loadT);
    this.ph.classList.toggle('loading', on);
    const slow = $('lvloadSlow'); slow.hidden = true; slow.textContent = '';
    if (on) this.loadT = window.setTimeout(() => { slow.textContent = t('loadingSlow'); slow.hidden = false; }, 8000);
  }

  private introDelay(signal: AbortSignal) {
    return new Promise<void>(resolve => {
      if (signal.aborted) return resolve();
      const finish = () => { clearTimeout(timer); signal.removeEventListener('abort', finish); resolve(); };
      const timer = window.setTimeout(finish, 1550);
      signal.addEventListener('abort', finish, { once: true });
    });
  }

  private modalOpen() { return !!this.ph.querySelector('.over.on,.polwrap'); }

  /** Návod nesmie prekryť Nastavenia, potvrdenie odchodu ani skrytú stránku. */
  private waitForTutorial(signal: AbortSignal) {
    return new Promise<void>(resolve => {
      const finish = () => { observer.disconnect(); signal.removeEventListener('abort', finish); document.removeEventListener('visibilitychange', check); resolve(); };
      const check = () => { if (signal.aborted || (!this.modalOpen() && !document.hidden)) finish(); };
      const observer = new MutationObserver(check);
      observer.observe(this.ph, { attributes: true, attributeFilter: ['class'], childList: true, subtree: true });
      signal.addEventListener('abort', finish, { once: true });
      document.addEventListener('visibilitychange', check);
      check();
    });
  }

  /** Scéna vľavo, ovládanie a slová vpravo (mobil naležato, počítač). */
  private sideBySide() { return this.ph.classList.contains('land') || this.ph.classList.contains('wide'); }

  /** Návod v 5 krokoch. Čas pritom stojí. Po dokončení sa uloží, že hráč návod videl. */
  private async tutorial(signal: AbortSignal) {
    const untimed = !!this.play?.training;
    const pet = this.petOf(this.p.pet);
    const steps = [['pills', 'tut1'], ['scene', 'tut2'], ['timer', untimed ? 'tut3t' : 'tut3'], ['mag', 'tut4'], ['prog', untimed ? 'tut5t' : 'tut5']]
      
      // Naležato a na počítači sú slová vpravo; text sa vyberá pri každom vykreslení, lebo hráč môže displej otočiť.
      .map(([id, key]) => ({ el: $(id), text: () => t(key === 'tut1' && this.sideBySide() ? 'tut1r' : key, { p: pet?.name ?? '' }) }));
    const all = await runTutorial(this.ph, this.petImg(this.p.pet), steps, { next: t('tutNext'), go: t('tutGo'), skip: t('tutSkip') }, signal);
    if (signal.aborted) return;
    if (all) { this.p.tutorialDone = true; this.save(); } else if (!this.p.tutorialDone) this.toast(t('tutLater'));
  }

  /** „Ako hrať?“ z nastavení: v rozohranom leveli návod ukáže a hra pokračuje, inak sa spustí prvý level. */
  private async replayTutorial() {
    const pl = this.play;
    if (pl && !this.screen && !pl.ended) {
      if (this.startingLevel) { this.forceTut = true; this.closeMenu(); return; }
      this.tutorialStart?.abort();
      const startup = new AbortController(); this.tutorialStart = startup;
      $('menu').classList.remove('on'); this.saveSet();
      this.ph.classList.remove('paused'); // len vzhľad, čas ostáva zastavený
      await this.tutorial(startup.signal);
      if (this.tutorialStart === startup) this.tutorialStart = null;
      if (!startup.signal.aborted && this.play === pl && !document.hidden) this.pause(false, true);
      return;
    }
    if (!this.profile) return;
    this.closeMenu();
    this.forceTut = true;
    this.startLevel(this.regularThemes()[0], 1);
  }

  /** Obrázok levelu zaberie všetko voľné miesto medzi hornou lištou a časťou s ukazovateľom a slovami. */
  private layoutScene(th: Theme) {
    const sc = $('scene'), ph = this.ph;
    const k0 = ph.getBoundingClientRect().width / ph.offsetWidth || 1;
    let sw: number, sh: number, k: number;
    if (ph.classList.contains('land')) {
      // Na šírku: obrázok na celú výšku vľavo, šírka stĺpca podľa obrázka, zvyšok patrí ovládaniu.
      const availH = ph.offsetHeight - 12, availW = ph.offsetWidth * 0.62 - 12;
      k = Math.min(availW / th.w, availH / th.h); sw = Math.round(th.w * k); sh = Math.round(th.h * k);
      sc.style.left = '4px';
      sc.style.top = Math.round((ph.offsetHeight - sh - 8) / 2) + 'px';
      ph.style.setProperty('--scw', sw + 8 + 8 + 'px');
    } else if (ph.classList.contains('wide')) {
      const topB = (document.querySelector('.top')!.getBoundingClientRect().bottom - ph.getBoundingClientRect().top) / k0;
      const colW = ph.offsetWidth - 360, availW = colW - 32, availH = ph.offsetHeight - topB - 16;
      k = Math.min(availW / th.w, availH / th.h); sw = Math.round(th.w * k); sh = Math.round(th.h * k);
      sc.style.left = Math.round((colW - sw - 8) / 2) + 'px';
      sc.style.top = Math.round(topB + (availH - sh - 8) / 2 + 2) + 'px';
    } else {
      sc.style.left = sc.style.top = '';
      sc.style.height = '0px';
      const top = (sc.getBoundingClientRect().top - ph.getBoundingClientRect().top) / k0;
      const below = ($('pills').getBoundingClientRect().bottom - sc.getBoundingClientRect().bottom) / k0; // ukazovateľ + slová pod obrázkom
      const availW = ph.offsetWidth - 16 - 8, availH = ph.offsetHeight - top - 8 - below - 10;
      k = Math.min(availW / th.w, availH / th.h); sw = Math.round(th.w * k); sh = Math.round(th.h * k);
    }
    sc.style.width = sw + 8 + 'px'; sc.style.height = sh + 8 + 'px';
    sc.dataset.k = String(k);
    if (th.id === SPECIAL_ID) this.board.fit();
  }

  /** Veľká výzva: všetky veci z dokončených tém sú jedna veľká téma. */
  private async specialTheme(entry: ThemeEntry): Promise<Theme> {
    const done = new Set(completedThemes(this.p.progress, this.regularThemes()));
    const themes = await Promise.all(this.cat.themes.filter(e => !e.special && done.has(e.id)).map(e => loadTheme(e)));
    return { id: entry.id, name: entry.name ?? { sk: 'Veľká výzva', en: 'Grand challenge', de: 'Große Herausforderung', es: 'Gran desafío', fr: 'Grand défi' }, image: '', w: PAGE_W, h: PAGE_H, items: themes.flatMap(th => th.items) };
  }

  /** Ťuknutie na tabuľu Veľkej výzvy. */
  private boardTap(id: string | null, x: number, y: number) {
    const pl = this.play; if (!pl || pl.ended || this.ph.classList.contains('paused') || this.ph.classList.contains('introing') || this.screen) return;
    this.processTap(id, x, y);
  }

  private stopLevel() {
    this.levelStart?.abort(); this.levelStart = null;
    this.tutorialStart?.abort(); this.tutorialStart = null;
    this.setLoading(false);
    this.ph.classList.remove('halloween-play', 'introing', 'paused');
    $('intro').classList.remove('on');
    $('card').classList.remove('halloween-win', 'christmas-win', 'farm-win', 'seaside-win', 'school-win');
    paintAtlas($('card'), null, 'atlas-win');
    this.clearWordCard();
    if (this.play) { clearInterval(this.play.timer); this.play = null; }
    // Mimo hry nesmú v strome prístupnosti zostať staré hodnoty z posledného levelu.
    for (const id of ['tsec', 'cnt', 'pills', 'subs', 'prog']) $(id).textContent = '';
    setAriaLabel($('timer'), 'ariaPause');
    this.view.destroy();
    this.board.destroy();
  }

  private tick() {
    const pl = this.play; if (!pl || pl.ended) return;
    const now = performance.now(), st = pl.run.update(now);
    if (pl.run.state === 'running' && !document.hidden) addTime(this.p.learn, now - this.lastTick);
    this.lastTick = now;
    this.paintTime();
    if (st === 'lost') this.end();
  }

  private paintTime() {
    const pl = this.play; if (!pl) return;
    const r = pl.run, left = r.timeLeft;
    const timeLabel = r.untimed ? '∞' : left + ' s';
    if ($('tsec').textContent !== timeLabel) $('tsec').textContent = timeLabel;
    setAriaLabel($('timer'), 'ariaPauseTime', { s: timeLabel });
    $('timer').classList.toggle('low', !r.untimed && left <= 10);
    const inv = this.p.inventory, haveTime = !pl.training && !r.extraTimeUsed && (inv.time ?? 0) > 0;
    $('tplus').classList.toggle('on', haveTime || r.canExtraTime);
    $('tplus').classList.toggle('wait', haveTime && !r.canExtraTime);
    const lock = $('lock');
    if (r.locked) { lock.classList.add('on'); $('lockn').textContent = String(r.lockLeft); } else lock.classList.remove('on');
  }

  private paintMag() {
    const pl = this.play, m = this.p.progress.magnifiers;
    $('magn').textContent = String(m);
    $('magn').style.display = pl?.run.magnifierUsed || pl?.training ? 'none' : '';
    $('mag').classList.toggle('used', !!pl?.run.magnifierUsed || (m <= 0 && !pl?.training));
    // Údaj o počte je súčasťou mena len vtedy, keď ho naozaj vidieť.
    const used = !!pl?.run.magnifierUsed;
    $('mag').title = used ? t('oneLupa') : '';
    setAriaLabel($('mag'), used ? 'oneLupa' : pl?.training ? 'ariaLupa' : 'ariaLupaCount', { n: m });
  }

  /** Dlaždica „ešte N“: v zozname je menej vecí ako cieľ levelu, ostatné pribudnú po nájdení. */
  private moreTile(pl: Play) {
    const left = pl.run.total - pl.run.found.length - pl.run.shown.length;
    return left > 0 ? `<span class="btn pill more" style="font-size:16px" aria-label="${esc(t('moreLeft', { n: left }))}">+${left}</span>` : '';
  }

  private drawPills() {
    const pl = this.play; if (!pl) return;
    const fsize = (w: string) => (w.length > 16 ? 14 : w.length > 12 ? 15 : 16);
    $('pills').innerHTML = pl.run.shown.map(id => {
      const it = pl.items.get(id)!, w = this.label(it);
      return `<button class="btn pill" data-id="${id}" style="font-size:${fsize(w)}px"><span class="th" style="background-image:url(${it.cut.src}),radial-gradient(circle at 35% 30%,#fff,#CFE6FF)"></span><span class="lbl">${esc(w)}</span></button>`;
    }).join('') + this.moreTile(pl);
    const P = $('pills'); let n = 0;
    P.classList.remove('tight');
    // Obsah je v strede zoznamu, takže môže pretekať aj hore: porovnáva sa poloha bublín, nie scrollHeight.
    const overflows = () => {
      const pills = [...P.querySelectorAll<HTMLElement>('.pill')], top = P.offsetTop - 4, bottom = P.offsetTop + P.offsetHeight + 4;
      return pills.some(b => b.offsetTop < top || b.offsetTop + b.offsetHeight > bottom);
    };
    if (overflows()) P.classList.add('tight');
    while (overflows() && n++ < 3) P.querySelectorAll<HTMLElement>('.pill').forEach(b => { b.style.fontSize = parseFloat(b.style.fontSize) - 1 + 'px'; });
    if (this.wordCardItem && this.sideBySide()) this.placeWordCard($('wcard'), this.wordCardItem); // slová sa mohli preskupiť
  }

  private tapAt(x: number, y: number) {
    const pl = this.play; if (!pl || pl.ended || this.ph.classList.contains('paused') || this.ph.classList.contains('introing') || this.screen) return;
    if (pl.run.locked) return; // trest za chyby: počas odpočtu sa kliky na scénu ignorujú
    const id = this.shownAt(x, y) ?? hitTest(x, y, this.targets(pl.run.found));
    this.processTap(id, x, y);
  }

  private sceneK() { return Number($('scene').dataset.k) || 1; }
  private targets(ids: string[]) {
    const pl = this.play!, pad = 6 / this.sceneK();
    return ids.flatMap(id => { const it = pl.items.get(id)!; return [it.box, ...(it.alts ?? [])].map((b, i) => ({ id, alt: i > 0, box: [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad] as const })); });
  }
  /** Hľadaný predmet (z bublín) na danom mieste obrázka. */
  private shownAt(x: number, y: number) { return hitTest(x, y, this.targets(this.play!.run.shown), 36 / this.sceneK()); }

  private processTap(id: string | null, x: number, y: number) {
    const pl = this.play!;
    if (pl.run.locked) return;
    const it = id ? pl.items.get(id) : undefined;
    const equivalent = pl.entry.special && it && !pl.run.shown.includes(it.id)
      ? pl.run.shown.find(shown => sameWord(it, pl.items.get(shown)!, this.p.wordLang)) : undefined;
    const r = pl.run.tap(id, performance.now(), equivalent);
    if (r.kind === 'hit' && markFound(this.p.learn, r.id)) this.save(); // prvé nájdenie sa zapíše hneď
    if (r.kind === 'hit') return this.found(pl.items.get(r.id)!, r.won, equivalent);
    if (r.kind === 'shield') {
      this.p.inventory.shield = Math.max(0, (this.p.inventory.shield ?? 0) - 1);
      $('shb').classList.add('used'); sfx.tap(); this.toast(t('shGuard')); this.save(); return;
    }
    if (r.kind === 'miss') { sfx.bad(); buzz(120); this.fx().miss(x, y); this.paintTime(); }
  }

  private fx() { return this.play?.entry.special ? this.board : this.view; }

  private paintCount() {
    const pl = this.play; if (!pl) return;
    $('cnt').innerHTML = `<b>${pl.run.found.length}</b>/${pl.items.size}`;
  }

  /** Hlavné slovíčko je vždy navrchu; ostatné jazyky určuje hráč. */
  private wordCard(it: ThemeItem) {
    const wl = this.p.wordLang, el = $('wcard');
    const rows = bubbleTranslations(wl, this.settings.bubbleLangs).map(l => `<i>${l}</i><span lang="${l}">${esc(it.name[l])}</span>`).join('');
    el.innerHTML = `<b lang="${wl}">${esc(this.label(it))}</b>${rows ? `<p>${rows}</p>` : ''}`;
    el.classList.toggle('single', !rows);
    this.wordCardItem = it;
    el.setAttribute('role', 'button'); el.setAttribute('aria-label', `${t('repeatWord')}: ${this.label(it)}`);
    el.onclick = e => { e.stopPropagation(); if (!this.tapUnderCard(e)) this.say(it); };
    this.placeWordCard(el, it);
    el.inert = false; el.removeAttribute('aria-hidden');
    el.classList.add('on');
    clearTimeout(this.wcT); this.wcT = window.setTimeout(() => this.hideWordCard(), 2200);
  }
  /** Karta nesmie blokovať hľadanie: ak je pod prstom hľadaný predmet, ťuk patrí jemu. Inak karta zopakuje slovo. */
  private tapUnderCard(e: MouseEvent): boolean {
    const pl = this.play;
    if (!pl || pl.ended || pl.run.locked || e.detail === 0 || $('wcard').parentElement !== $('scene')) return false;
    if (pl.entry.special) {
      const id = document.elementsFromPoint(e.clientX, e.clientY).map(n => n.closest<HTMLElement>('#board [data-id]')).find(n => n)?.dataset.id;
      const item = id ? pl.items.get(id) : undefined;
      if (!item || !pl.run.shown.some(s => s === id || sameWord(item, pl.items.get(s)!, this.p.wordLang)) || pl.run.found.includes(item.id)) return false;
      const r = $('board').getBoundingClientRect(), u = r.height / PAGE_H;
      this.boardTap(item.id, (e.clientX - r.left) / u, (e.clientY - r.top) / u);
      return true;
    }
    const c = $('game').querySelector('canvas')?.getBoundingClientRect(); if (!c?.width) return false;
    const x = (e.clientX - c.left) * pl.theme.w / c.width, y = (e.clientY - c.top) * pl.theme.h / c.height;
    if (!this.shownAt(x, y)) return false;
    this.tapAt(x, y);
    return true;
  }
  private wcT = 0;
  private wordCardItem: ThemeItem | null = null;
  /** Skrytá karta nie je pre čítačku ani klávesnicu (opacity 0 ju zo stromu prístupnosti neodstráni). */
  private hideWordCard() { this.wordCardItem = null; const el = $('wcard'); el.classList.remove('on'); el.inert = true; el.setAttribute('aria-hidden', 'true'); }
  /** Pri reštarte, ďalšom leveli aj odchode zmizne aj obsah karty a jej výslovnosť, takže nezostane preklad z predošlého pokusu. */
  private clearWordCard() {
    clearTimeout(this.wcT); this.hideWordCard();
    const el = $('wcard'); el.textContent = ''; el.onclick = null; el.removeAttribute('role'); el.removeAttribute('aria-label');
  }
  /** Karta slova leží vždy celá vo vnútri scény: na tej polovici, kde nie je nájdený predmet (nezakrýva ho a neorezáva sa o okraj). */
  private placeWordCard(el: HTMLElement, it: ThemeItem) {
    if (this.placeCardAside(el)) return;
    if (el.parentElement !== $('scene')) $('scene').appendChild(el);
    // karta je potomok scény (orezáva ju jej okraj), preto sa rozmery berú z vnútra scény, bez mierky okna
    const sc = $('scene'), pl = this.play, w = sc.clientWidth, h = sc.clientHeight, gap = 8;
    const cw = Math.max(0, w - 2 * gap - 4), chMax = Math.max(0, h - 2 * gap);
    el.style.maxWidth = cw + 'px'; el.style.minWidth = Math.min(200, cw) + 'px';
    el.style.maxHeight = chMax + 'px'; el.classList.toggle('compact', w < 240 || h < 240);
    el.style.left = w / 2 + 'px';
    const th = pl?.theme, lower = !!th && !pl.entry.special && (it.box[1] + it.box[3]) / 2 > th.h * 0.5;
    const ch = el.offsetHeight || 120;
    const y = lower ? gap : h - ch - gap;
    el.style.bottom = 'auto';
    el.style.top = Math.min(Math.max(gap, y), Math.max(gap, h - ch - gap)) + 'px';
  }

  /** Naležato a na počítači patrí karta na voľné miesto pod slovami, aby nezakrývala obrázok. Ak sa nezmestí, ostane v scéne. */
  private placeCardAside(el: HTMLElement): boolean {
    if (!this.sideBySide()) return false;
    const P = $('pills'), side = $('wside');
    const bottom = Math.max(P.offsetTop, ...[...P.querySelectorAll<HTMLElement>('.pill')].map(b => b.offsetTop + b.offsetHeight));
    const top = bottom + 7, free = this.ph.offsetHeight - top - 7;
    side.style.cssText = `left:${P.offsetLeft}px;top:${top}px;width:${P.offsetWidth}px`;
    if (el.parentElement !== side) side.appendChild(el);
    el.classList.remove('compact'); el.style.cssText = '';
    if (el.offsetHeight > free) el.classList.add('compact');
    return el.offsetHeight <= free;
  }

  /** Povie slovo v jazyku slovíčok (výslovnosť sa dá opakovať ťuknutím na kartu, na slovo v zozname aj po leveli). */
  private say(it: ThemeItem) { sayWord(it.sound[this.p.wordLang], it.name[this.p.wordLang], this.p.wordLang, this.settings.voiceType); }

  private found(it: ThemeItem, won: boolean, matchedPill = it.id) {
    const pl = this.play!;
    sfx.found(equippedKey(this.p, 'snd'));
    this.say(it);
    this.fx().clearHint();
    this.fx().found(it);
    $('prog').children[pl.run.found.length - 1]?.classList.add('on');
    this.paintCount();
    this.wordCard(it);
    const pill = $('pills').querySelector(`[data-id="${CSS.escape(matchedPill)}"]`);
    pill?.classList.add('done');
    setTimeout(() => {
      if (this.play !== pl || pl.ended) return;
      if (pl.entry.special && !won && pl.run.shown.length === 0) {
        // strana je hotová: tabuľa sa sama posunie na najbližšiu stranu, kde ešte niečo ostalo
        const next = [...pl.run.pagesLeft].sort((x, y) => Math.abs(x - pl.run.page) - Math.abs(y - pl.run.page))[0];
        if (next !== undefined) { pl.run.setPage(next); this.board.goto(next); }
      }
      this.drawPills();
    }, 650);
    if (won) setTimeout(() => { if (this.play === pl) this.end(); }, 700);
  }

  private end() {
    const pl = this.play; if (!pl || pl.ended) return;
    pl.ended = true; clearInterval(pl.timer);
    if (pl.training) return this.endTraining(pl);
    const res = pl.run.result();
    const regular = this.regularThemes();
    const before = themeStars(this.p.progress, pl.entry.id)[pl.level - 1] ?? 0;
    const reward = applyResult(this.p.progress, pl.entry.id, pl.level, res.stars, petsOf(pl.entry), regular);
    this.save();
    $('coins').textContent = String(this.p.progress.coins);
    if (res.won) { sfx.win(); this.confetti(); } else sfx.lose();
    const card = $('card');
    const namedReward = !!reward.pet && reward.pet === pl.entry.pet;
    const christmasWin = namedReward && pl.entry.id === 'vianoce';
    const halloweenWin = namedReward && pl.entry.id === 'halloween';
    const farmWin = namedReward && pl.entry.id === 'zvierata-a-farma';
    const seasideWin = namedReward && pl.entry.id === 'dovolenka-pri-mori';
    const schoolWin = namedReward && pl.entry.id === 'skola';
    const atlasWin = reward.pet ? atlasMap(pl.entry.id) : null;
    paintAtlas(card, atlasWin, 'atlas-win');
    const illustratedWin = halloweenWin || christmasWin || farmWin || seasideWin || schoolWin || !!atlasWin;
    card.classList.toggle('halloween-win', halloweenWin);
    card.classList.toggle('christmas-win', christmasWin);
    card.classList.toggle('school-win', schoolWin);
    card.classList.toggle('seaside-win', seasideWin);
    card.classList.toggle('farm-win', farmWin);
    card.innerHTML = res.won
      ? `<h2>${t('great')}</h2><div class="stars">${[1, 2, 3].map(i => (i <= res.stars ? `<em style="animation-delay:${i * 0.18}s"><svg class="s3"><use href="#st3"/></svg></em>` : `<s>${STAR_E}</s>`)).join('')}</div>
         <p>${t('result', { s: res.timeLeft, e: res.errors, c: reward.coins })}</p>
         <p class="why">${reward.newStars > 0 ? t('coinsWhy', { c: reward.coins, s: reward.newStars, p: COINS_PER_STAR[pl.level - 1], n: pl.level }) : t('coinsNone', { b: before })}</p>${res.stars < 3 && pl.level === LEVELS ? `<p class="need">${t('need3pet')}</p>` : ''}
         ${res.stars >= UNLOCK_STARS && pl.level < LEVELS ? `<button class="btn pill" id="nextLv" style="width:220px;margin:0 auto 14px;padding:0">${t('nextLv')} ▶</button><button class="lnk" id="again">${t('again')}</button>`
           : `<button class="btn pill" id="again" style="width:200px;margin:0 auto;padding:0">${t('again')}</button>`}`
      : `<h2>${t('timeUp')}</h2><p>${t('foundOf', { f: res.found, n: res.total })}</p><p class="why">${t('coinsLose')}</p><button class="btn pill" id="again" style="width:200px;margin:0 auto;padding:0">${t('retry')}</button>`;
    card.insertAdjacentHTML('beforeend', `<button class="lnk" id="train">${t('trainBtn')}</button><button class="lnk" id="toMap">${t('levelsMap')}</button>`);
    if (reward.specialOpened) { card.insertAdjacentHTML('afterbegin', `<div class="petwin"><b>${t('spOpenT')}</b><small>${t('spOpenM')}</small></div>`); this.confetti(true); sfx.fanfare(); }
    if (reward.pet) card.insertAdjacentHTML('afterbegin', `<div class="petwin">${this.petImg(reward.pet)}<b>${t('petNew')}</b><small>${t('petLupy')}</small></div>`);
    if (illustratedWin && reward.pet) {
      const petWin = card.querySelector('.petwin')!;
      card.querySelector('h2')?.remove();
      card.querySelector('.stars')?.after(petWin);
      petWin.querySelector('b')?.remove();
      petWin.insertAdjacentHTML('beforebegin', `<h2>${esc(t(christmasWin ? 'christmasRewardTitle' : farmWin ? 'farmRewardTitle' : schoolWin ? 'schoolRewardTitle' : atlasWin ? 'atlasRewardTitle' : 'petUnlockedTitle', { p: this.petOf(reward.pet)?.name ?? reward.pet }))}</h2>`);
      card.insertAdjacentHTML('afterbegin', `<div class="hw-win-title">${esc(this.themeLabel(pl.entry))}</div>`);
    }
    $('over').classList.add('on');
    if (illustratedWin) $('over').scrollTop = 0;
    $('again').onclick = () => { sfx.tap(); this.startLevel(pl.entry.id, pl.level, pl.training); };
    const next = document.getElementById('nextLv');
    if (next) next.onclick = () => { sfx.ok(); this.startLevel(pl.entry.id, pl.level + 1, pl.training); };
    $('train').onclick = () => { sfx.tap(); this.startLevel(pl.entry.id, pl.level, true); };
    $('toMap').onclick = () => { sfx.tap(); $('over').classList.remove('on'); this.stopLevel(); this.show('s-levels'); };
    if (reward.pet) {
      sfx.fanfare(); this.confetti(true);
      card.querySelector('.petwin img')?.classList.add('jump');
      const room = document.createElement('button');
      room.className = 'btn pill'; room.style.cssText = 'width:220px;margin:0 auto 10px;padding:0'; room.textContent = t('toRoom');
      room.onclick = () => { sfx.tap(); this.roomFrom = 's-home'; $('over').classList.remove('on'); this.stopLevel(); this.show('s-room'); };
      card.querySelector('.petwin')!.after(room);
      if (illustratedWin) room.classList.add('hw-room');
    }
    this.splitCard(card);
  }

  /** Naležato stoja tlačidlá vedľa výsledku, aby boli vždy viditeľné; na výšku sa poradie nemení. */
  private splitCard(card: HTMLElement) {
    const info = document.createElement('div'), acts = document.createElement('div'); info.className = 'cinfo'; acts.className = 'cacts';
    for (const n of [...card.children]) (n.matches('#nextLv,#again,#train,#toMap,#real') ? acts : info).append(n);
    card.append(info, acts);
  }

  /** Koniec tréningu: bez hviezd, mincí a postupu. Dá sa slová si zopakovať, trénovať znova alebo hrať naozaj. */
  private endTraining(pl: Play) {
    sfx.win();
    const words = pl.run.found.map(id => pl.items.get(id)!).map(it => `<button data-w="${esc(it.id)}" aria-label="${esc(t('repeatWord'))}: ${esc(this.label(it))}">${esc(this.label(it))}</button>`).join('');
    const card = $('card');
    card.innerHTML = `<h2>${t('great')}</h2><p class="train">${t('trainDone')}</p>
      <p class="train"><b>${t('levelWords')}</b></p><div class="words">${words}</div>
      <button class="btn pill" id="real" style="width:220px;margin:0 auto 10px;padding:0">${t('playReal')} ▶</button>
      <button class="lnk" id="again">${t('trainBtn')}</button><button class="lnk" id="toMap">${t('levelsMap')}</button>`;
    $('over').classList.add('on');
    card.querySelector('.words')!.addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-w]'); if (!b) return;
      const it = pl.items.get(b.dataset.w!); if (it) this.say(it);
    });
    this.splitCard(card);
    $('real').onclick = () => { sfx.ok(); this.startLevel(pl.entry.id, pl.level, false); };
    $('again').onclick = () => { sfx.tap(); this.startLevel(pl.entry.id, pl.level, true); };
    $('toMap').onclick = () => { sfx.tap(); $('over').classList.remove('on'); this.stopLevel(); this.show('s-levels'); };
  }

  private useMagnifier() {
    const pl = this.play; if (!pl || pl.ended || this.ph.classList.contains('paused') || this.ph.classList.contains('introing')) return;
    if (!pl.training && this.p.progress.magnifiers <= 0) { sfx.bad(); this.toast(t('noLupy')); return; }
    if (pl.run.magnifierUsed) { sfx.tap(); this.toast(t('oneLupa')); return; }
    const id = pl.run.useMagnifier(); if (!id) return;
    markReview(this.p.learn, id); // slovo s nápovedou patrí na opakovanie, samo sa tým neodomkne
    if (!pl.training) this.p.progress.magnifiers--;
    this.save();
    sfx.tap(); this.paintMag();
    if (pl.entry.special) {
      const pg = pl.run.pageOfItem(id);
      if (pg !== pl.run.page) { pl.run.setPage(pg); this.board.goto(pg); this.drawPills(); }
    }
    this.fx().hint(pl.items.get(id)!, MAGNIFIER_SECONDS);
    const pill = $('pills').querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`);
    pill?.classList.add('lupa'); setTimeout(() => pill?.classList.remove('lupa'), MAGNIFIER_SECONDS * 1000);
  }

  private pause(on: boolean, silent = false) {
    const pl = this.play;
    if (!pl || pl.ended) { this.ph.classList.toggle('paused', false); return; }
    const now = performance.now();
    const paused = on || this.ph.classList.contains('loading') || document.hidden || !!this.screen || this.modalOpen();
    if (paused) pl.run.pause(now); else pl.run.resume(now);
    this.ph.classList.toggle('paused', paused);
    if (!silent) sfx.tap();
  }

  private daily() {
    if (!this.profile) return;
    if (dailyBonus(this.p.progress, localDay())) { this.save(); sfx.ok(); this.confetti(); $('bonus').classList.add('on'); if (this.screen === 's-home') this.render('s-home'); }
    else this.save();
  }

  /* ---------- nastavenia ---------- */
  private paintSettings() {
    (['music', 'sfx', 'voice'] as const).forEach(ch => {
      const r = $<HTMLInputElement>('v-' + ch), row = r.closest('.vol')!;
      r.value = String(this.settings[ch]); r.style.setProperty('--p', this.settings[ch] + '%');
      row.querySelector('.pc')!.textContent = this.settings.mute[ch] ? t('off') : this.settings[ch] + ' %';
      row.querySelector('.ico')!.classList.toggle('off', !vol(ch)); row.classList.toggle('mut', !vol(ch));
      // názov tlačidla ostáva rovnaký, aktuálny stav (vypnuté/zapnuté) nesie aria-pressed a text hlasitosti
      row.querySelector('.ico')!.setAttribute('aria-pressed', String(!!this.settings.mute[ch]));
      r.setAttribute('aria-valuetext', this.settings.mute[ch] ? t('off') : this.settings[ch] + ' %');
    });
    document.querySelectorAll<HTMLElement>('[data-h]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.h === this.settings.voiceType)));
    document.querySelectorAll<HTMLElement>('[data-r]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.r! === this.settings.rate)));
    $('vib').setAttribute('aria-checked', String(this.settings.vibration));
    $('tr').setAttribute('aria-checked', String(this.settings.training));
    if (this.profile) {
      document.querySelectorAll<HTMLElement>('#mlangs [data-l]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.l === this.p.wordLang)));
      document.querySelectorAll<HTMLElement>('#ulangs [data-u]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.u === this.p.uiLang)));
    }
    const wl = this.profile?.wordLang ?? 'sk';
    for (const b of document.querySelectorAll<HTMLButtonElement>('#bubbleLangs [data-bubble]')) {
      const lang = b.dataset.bubble as Lang;
      const main = lang === wl;
      b.disabled = main;
      b.setAttribute('aria-pressed', String(main || this.settings.bubbleLangs.includes(lang)));
      b.setAttribute('aria-label', `${lang.toUpperCase()}, ${LANG_NAMES[lang]}` + (main ? ` (${t('bubbleMain')})` : ''));
      b.classList.toggle('bubble-main', main);
    }
    const pl = this.play, note = $('modeNote');
    note.hidden = !pl || !!this.screen || pl.training === this.settings.training;
    if (!note.hidden) note.textContent = t(pl!.training ? 'modeTraining' : 'modeTimed');
    $('restart').style.display = this.play && !this.screen ? '' : 'none';
    refreshVolumes();
    this.saveSet();
  }

  private openMenu() { this.armBack(); this.pause(true, true); sfx.tap(); this.paintSettings(); $('menu').classList.add('on'); }
  private closeMenu() { $('menu').classList.remove('on'); this.saveSet(); if (this.play && !this.screen && !this.play.ended) this.pause(false, true); }

  private setUiLang(l: Lang) {
    if (this.profile) this.p.uiLang = l;
    setLang(l); applyI18n(this.ph); this.paintSettings(); this.save();
    if (this.screen) this.render(this.screen);
    this.paintOffline();
    if (this.play) { this.paintLevelTitle(); this.paintTime(); this.paintMag(); this.layoutScene(this.play.theme); }
  }

  private paintLevelTitle() {
    if (!this.play) return;
    const title = document.createElement('span'), level = document.createElement('small');
    title.textContent = this.themeLabel(this.play.entry);
    level.textContent = t('levelN', { n: this.play.level });
    $('ttl').replaceChildren(title, level);
  }

  private dismissModal(): boolean {
    const privacy = this.ph.querySelector<HTMLButtonElement>('.polwrap .polx');
    if (privacy) { privacy.click(); return true; }
    const tut = this.ph.querySelector<HTMLButtonElement>('.tut .skip');
    if (tut) { tut.click(); return true; }
    if ($('confirm').classList.contains('on')) { $('cfNo').click(); return true; }
    if ($('leave').classList.contains('on')) { $('leaveStay').click(); return true; }
    if ($('pick').classList.contains('on')) { $('pickNo').click(); return true; }
    if ($('info').classList.contains('on')) { $('infoOk').click(); return true; }
    if ($('menu').classList.contains('on')) { this.closeMenu(); return true; }
    if ($('bonus').classList.contains('on')) { $('bonusOk').click(); return true; }
    return false;
  }

  private goBack(): boolean {
    if (this.dismissModal()) return true;
    if ($('over').classList.contains('on')) { $('toMap').click(); return true; }
    if (this.play && !this.screen) { $('back').click(); return true; }
    const back3: Record<string, string> = { 's-me': 'meBack', 's-dict': 'dBack', 's-word': 'wBack', 's-parents': 'rBack', 's-review': 'vBack', 's-practice': 'qBack' };
    if (this.screen && back3[this.screen]) { $(back3[this.screen]).click(); return true; }
    if (this.screen === 's-levels') { this.ph.querySelector<HTMLButtonElement>('#s-levels [data-go]')?.click(); return true; }
    if (this.screen === 's-profile' && this.profile) { $('profBack').click(); return true; }
    if (this.screen && ['s-themes','s-shop','s-room'].includes(this.screen)) {
      this.ph.querySelector<HTMLButtonElement>('#'+this.screen+' [data-go]')?.click(); return true;
    }
    return false;
  }

  /* ---------- udalosti ---------- */
  /** Čo je pod otvorenou obrazovkou alebo oknom, nie je pre klávesnicu ani čítačku obrazovky dostupné (inert). */
  private watchInert() { watchGameFocus(this.ph); }

  private bind() {
    $('ulangs').innerHTML = LANGS.map(k => `<button class="chip2" data-u="${k}">${k.toUpperCase()}</button>`).join('');
    $('mlangs').innerHTML = LANGS.map(k => `<button class="chip2" data-l="${k}">${k.toUpperCase()}</button>`).join('');
    $('bubbleLangs').innerHTML = LANGS.map(k => `<button type="button" class="chip2" data-bubble="${k}">${k.toUpperCase()}</button>`).join('');

    $('hlangs').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-u]'); if (!b) return;
      setLang(b.dataset.u as Lang); applyI18n(this.ph);
      this.draftAvatar = this.cat.avatars[0].id;
      $('hello').classList.remove('on'); sfx.ok(); this.show('s-profile');
    };
    $<HTMLInputElement>('nick').oninput = () => {
      const inp = $<HTMLInputElement>('nick');
      this.draftNick = inp.value.replace(/[<>]/g, '').slice(0, 12);
      if (inp.value !== this.draftNick) inp.value = this.draftNick; // vložený alebo diktovaný text sa skráti hneď, nie až pri uložení
      this.nickCheck();
    };
    $('avs').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (!b) return;
      this.draftAvatar = b.dataset.a!; this.settings.voiceType = this.avatar(this.draftAvatar).voice; this.saveSet();
      sfx.tap(); this.render('s-profile');
    };
    $('profOk').onclick = () => {
      const nick = this.draftNick.trim(); const nc = checkNick(nick); if (nc === 'short' || nc === 'bad') return;
      if (!this.profile) {
        const lang = (document.documentElement.lang || 'sk') as Lang;
        this.profile = newProfile(nick, this.draftAvatar, lang, this.cat.pets[0].id);
        this.profile.progress.pets = [this.cat.pets[0].id];
      } else { this.p.nick = nick; this.p.avatar = this.draftAvatar; }
      const first = this.screen === 's-profile' && !this.editing;
      this.editing = false; sfx.ok(); this.show(first ? 's-home' : 's-me'); this.daily();
    };
    $('meBtn').onclick = () => { sfx.tap(); this.show('s-me'); };
    $('pEdit').onclick = $('pAv').onclick = () => { sfx.tap(); this.editing = true; this.voiceBefore = this.settings.voiceType; this.draftNick = this.p.nick; this.draftAvatar = this.p.avatar; this.show('s-profile'); };
    $('meBack').onclick = () => { sfx.tap(); this.show('s-home'); };
    $('pReport').onclick = () => { sfx.tap(); this.show('s-parents'); };
    $('pPets').onclick = () => { sfx.tap(); this.roomFrom = 's-me'; this.show('s-room'); };
    $('dictBtn').onclick = () => { sfx.tap(); this.show('s-dict'); };
    // Druhé ťuknutie dvojkliku nesmie nič otvoriť na obrazovke, ktorá sa práve zmenila.
    this.ph.addEventListener('click', e => { if (e.detail > 1 && performance.now() - this.shownAt0 < 450) { e.stopPropagation(); e.preventDefault(); } }, true);
    $('hGear').onclick = () => this.openMenu();
    $('dismissLandscapeAdvice').onclick = () => {
      this.settings.landscapeAdviceDismissed = true; this.saveSet(); this.paintLandscapeAdvice();
    };
    $('retryOffline').onclick=()=>void this.offline.prepare('shell');
    $('saveThemeOffline').onclick=()=>{if(this.themeId&&!this.play&&navigator.onLine)void this.offline.saveGroups(this.offlineGroups(this.themeId));};
    $('updateHome').onclick=$('updateMap').onclick=()=>this.reloadUpdate();
    $('playBtn').onclick = () => { sfx.tap(); this.show('s-themes'); };
    $('roomBtn').onclick = () => { sfx.tap(); this.roomFrom = 's-home'; this.show('s-room'); };
    $('roomPet').onclick = e => { const b = e.currentTarget as HTMLElement; b.classList.remove('jump'); void b.offsetWidth; b.classList.add('jump'); sfx.ok(); };
    $('roomShop').onclick = () => { sfx.tap(); this.shopTab = 'room'; this.show('s-shop'); };
    $('shopBtn').onclick = () => { sfx.tap(); this.shopTab = 'help'; this.show('s-shop'); };
    $('lupaInfo').onclick = () => { sfx.tap(); this.shopTab = 'help'; this.show('s-shop'); };
    $('stabs').querySelectorAll<HTMLElement>('[data-tab]').forEach(b => b.onclick = () => { sfx.tap(); this.shopTab = b.dataset.tab!; this.renderShop(); });
    $('homePet').onclick = e => { const b = e.currentTarget as HTMLElement; b.classList.remove('jump'); void b.offsetWidth; b.classList.add('jump'); sfx.ok(); };
    this.ph.querySelectorAll<HTMLElement>('[data-go]').forEach(b => b.onclick = () => { sfx.tap(); this.show(this.screen === 's-room' ? this.roomFrom : b.dataset.go!); });
    $('tscroll').addEventListener('scroll', () => this.moreThemes(), { passive: true });
    $('tmore').onclick = () => { sfx.tap(); const sc = $('tscroll'); sc.scrollBy({ top: Math.round(sc.clientHeight * 0.8), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); };
    $('tgrid').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-t]'); if (!b) return;
      if (b.classList.contains('locked')) { sfx.bad(); this.toast(t('spInfo', { n: completedThemes(this.p.progress, this.regularThemes()).length })); return; }
      this.themeId = b.dataset.t!; sfx.tap(); this.show('s-levels');
    };
    $('path').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-n]');
      if (!b || b.classList.contains('locked')) { sfx.bad(); if (b) { const n = +b.dataset.n!; this.toast(t('need3', { n, s: UNLOCK_STARS, m: n - 1 })); } return; }
      sfx.ok(); this.startLevel(this.themeId, +b.dataset.n!);
    };
    $('lvPlay').onclick = () => { sfx.ok(); this.startLevel(this.themeId, +$('lvPlay').dataset.n!); };
    $('back').onclick = () => {
      sfx.tap();
      const pl = this.play;
      if (pl && !pl.ended) { this.pause(true, true); $('leave').classList.add('on'); return; } // najprv sa spýta, či hráč naozaj odíde
      this.stopLevel(); this.show(this.themeId ? 's-levels' : 's-home');
    };
    $('bonusOk').onclick = () => { sfx.tap(); $('bonus').classList.remove('on'); };
    $('leaveStay').onclick = () => { sfx.tap(); $('leave').classList.remove('on'); this.pause(false, true); };
    $('leaveGo').onclick = () => { sfx.tap(); $('leave').classList.remove('on'); this.stopLevel(); this.show(this.themeId ? 's-levels' : 's-home'); };
    $('gear').onclick = () => { if (this.play && !this.play.ended) this.openMenu(); };
    $('timer').onclick = () => { if ($('menu').classList.contains('on') || !this.play || this.play.ended) return; this.pause(!this.ph.classList.contains('paused')); };
    $('plb').onclick = e => { e.stopPropagation(); sfx.tap(); this.pause(false); };
    $('profBack').onclick = () => {
      if (this.editing && this.voiceBefore) { this.settings.voiceType = this.voiceBefore; this.saveSet(); } // zrušenie vráti aj hlas podľa avatara
      this.editing = false; sfx.tap(); this.show('s-me');
    };
    $('mag').onclick = () => this.useMagnifier();
    const shb = $('shb'); shb.onclick = () => { if (this.play && !this.play.training) { sfx.tap(); this.toast(t('shieldInfo')); } };
    shb.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); shb.click(); } };
    $('tplus').onclick = e => {
      e.stopPropagation(); const pl = this.play; if (!pl) return;
      if (!pl.run.canExtraTime) { sfx.tap(); this.toast(t('plus15Info')); return; }
      if ((this.p.inventory.time ?? 0) > 0 && pl.run.useExtraTime(performance.now())) {
        this.p.inventory.time = (this.p.inventory.time ?? 0) - 1; this.save(); // charge immediately, even if the player leaves or restarts
        sfx.ok(); this.paintTime();
      }
    };
    // nastavenia
    (['music', 'sfx', 'voice'] as const).forEach(ch => {
      const r = $<HTMLInputElement>('v-' + ch);
      r.oninput = () => { this.settings[ch] = +r.value; this.settings.mute[ch] = false; this.paintSettings(); };
      r.closest('.vol')!.querySelector<HTMLElement>('.ico')!.onclick = () => { this.settings.mute[ch] = !this.settings.mute[ch]; this.paintSettings(); };
    });
    $('hlasy').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-h]'); if (!b) return; this.settings.voiceType = b.dataset.h as Settings['voiceType']; sfx.tap(); this.paintSettings(); };
    $('rates').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-r]'); if (!b) return; this.settings.rate = +b.dataset.r!; sfx.tap(); this.paintSettings(); };
    $('vib').onclick = () => { this.settings.vibration = !this.settings.vibration; buzz(40); this.paintSettings(); };
    $('tr').onclick = () => { this.settings.training = !this.settings.training; sfx.tap(); this.paintSettings(); this.saveSet(); };
    $('pills').addEventListener('click', e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-id]'), pl = this.play;
      if (!b || !pl || pl.ended || this.ph.classList.contains('paused') || this.ph.classList.contains('introing')) return;
      const it = pl.items.get(b.dataset.id!); if (it) this.say(it);
    });
    $('ulangs').onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-u]'); if (b) { sfx.tap(); this.setUiLang(b.dataset.u as Lang); } };
    $('bubbleLangs').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-bubble]');
      if (!b || b.disabled || !this.profile) return;
      const lang = b.dataset.bubble as Lang;
      if (lang === this.p.wordLang || !LANGS.includes(lang)) return;
      this.settings.bubbleLangs = LANGS.filter(l => l === lang ? !this.settings.bubbleLangs.includes(l) : this.settings.bubbleLangs.includes(l));
      this.clearWordCard(); sfx.tap(); this.paintSettings();
    };
    $('mlangs').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-l]'); if (!b || !this.profile) return;
      this.p.wordLang = b.dataset.l as Lang; this.clearWordCard(); sfx.tap(); this.paintSettings(); this.drawPills(); this.save();
    };
    $('resume').onclick = () => { sfx.tap(); this.closeMenu(); };
    $('restart').onclick = () => { this.closeMenu(); if (this.play) this.startLevel(this.play.entry.id, this.play.level, this.play.training); };
    $('howto').onclick = () => { sfx.tap(); this.replayTutorial(); };
    $('exportProgress').onclick = () => { if (this.profile) downloadProfile(this.profile, this.settings); };
    const importFile = $<HTMLInputElement>('importFile');
    $('importProgress').onclick = () => importFile.click();
    importFile.onchange = async () => {
      const file = importFile.files?.[0]; importFile.value=''; if (!file) return;
      const value=await readImport(file,this.migrationCatalog);
      if (!value) { alert(t('importInvalid')); return; }
      if (!confirm(t('importConfirm'))) return;
      const result=saveProfile(this.store,value.profile);
      if (!result.saved) { alert(t('saveFailed')); return; }
      // Zmena je uložená: starý objekt už nesmie byť zapísaný ani pri pagehide/visibilitychange.
      this.profile=null;
      if (value.settings && !saveSettings(this.store,value.settings)) alert(t('settingsSaveFailed'));
      else if (!result.backup) alert(t('backupSaveFailed'));
      location.reload();
    };
    $('privacy').onclick = () => {
      sfx.tap();
      const o = document.createElement('div'); o.className = 'polwrap';
      o.innerHTML = `<iframe src="${resource('privacy.html')}#${document.documentElement.lang}" title="${t('privacy')}"></iframe><button class="btn ico polx" aria-label="OK">✕</button>`;
      this.ph.appendChild(o); o.querySelector<HTMLElement>('.polx')!.onclick = () => { sfx.tap(); o.remove(); };
    };
    let armT = 0;
    $('wipe').onclick = () => {
      const b = $('wipe'); sfx.tap();
      if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = t('wipeSure'); clearTimeout(armT); armT = window.setTimeout(() => { b.classList.remove('arm'); b.textContent = t('wipe'); }, 4000); return; }
      try { wipe(this.store); } catch { alert(t('saveFailed')); return; }
      this.profile = null; location.reload();
    };
    keyboardScene($('scene'), (x,y) => {
      const pl = this.play;
      if (!pl) return;
      if (pl.entry.special) this.board.keyboardTap(x,y);
      else this.tapAt(x*pl.theme.w,y*pl.theme.h);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && this.dismissModal()) { e.preventDefault(); }
    });
  }
}
