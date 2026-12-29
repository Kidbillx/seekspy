/** Môj slovník, výslovnosť, precvičovanie, rodičovský prehľad a slová na opakovanie. */
import { loadTheme, type ThemeEntry, type ThemeItem } from './content';
import { t, getLang, setAriaLabel } from './i18n';
import { playWord, stopVoice, sfx, vol, refreshVolumes } from './audio';
import { resource } from './release';
import { LANGS, type Lang, type Profile, type Settings } from './save/profile';
import { accuracy, addTime, answer, countFound, dictionaryOrder, percent, reviewIds, type Learn } from './logic/learn';
import { ALL_WORDS, TOTAL_WORDS, WORD_IDS, themeOfWord } from './words';
import { sameWord } from './logic/ambiguity';
import { shuffle } from './logic/random';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
export const art = (name: string) => resource(`img/ui/p3/${name}.webp`);
const icon = (name: string, cls = '') => `<svg class="ic ${cls}" aria-hidden="true"><use href="#${name}"/></svg>`;

/** Celé kresby pre slovník tam, kde je predmet v scéne orezaný alebo ho predloha kreslí inak. */
const WORD_ART: Record<string, string> = { 'vianoce-darcek': 'gift', 'vianoce-sane': 'sled', 'vianoce-stromcek': 'tree', 'vianoce-ciapka': 'hat', 'vianoce-pernik': 'ginger' };
export const wordImg = (it: ThemeItem) => WORD_ART[it.id] ? art(WORD_ART[it.id]) : it.cut.src;
const THEME_ART: Record<string, string> = {
  vianoce: 'img/ui/p3/tree.webp', halloween: 'img/ui/p3/pumpkin.webp', skola: 'img/ui/p3/books.webp', domov: 'img/ui/p3/thouse.webp',
  'dovolenka-pri-mori': 'img/items/dovolenka-pri-mori/lopta.webp', 'zvierata-a-farma': 'img/items/zvierata-a-farma/krava.webp',
  'zahrada-a-park': 'img/items/zahrada-a-park/kvet.webp', 'jedlo-a-napoje': 'img/items/jedlo-a-napoje/jablko.webp',
  'mesto-a-doprava': 'img/items/mesto-a-doprava/autobus.webp', 'sport-a-pohyb': 'img/items/sport-a-pohyb/lopta.webp',
};
const themeImg = (id: string) => `<img src="${THEME_ART[id] ? resource(THEME_ART[id]) : art('star')}" alt="" draggable="false">`;
const THEME_COLOR: Record<string, string> = { vianoce: 'g', halloween: 'p', skola: 'b', domov: 'o', 'dovolenka-pri-mori': 'c', 'zvierata-a-farma': 'g', 'zahrada-a-park': 'l', 'jedlo-a-napoje': 'r', 'mesto-a-doprava': 'b', 'sport-a-pohyb': 'o' };

export const pct = (n: number) => new Intl.NumberFormat(getLang(), { style: 'percent' }).format(n / 100);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export interface LearnHost {
  profile(): Profile; settings: Settings;
  save(): void; saveSet(): void;
  screen(): string | null; show(id: string): void;
  themes(): ThemeEntry[]; themeLabel(e: ThemeEntry): string; label(it: ThemeItem): string;
  avatar(): { html: string; color: string }; toast(msg: string): void; modalOpen(): boolean;
  /** Mapa levelov vybranej témy. */
  play(theme: string): void;
  petHtml(el: HTMLElement): void;
  /** Zmenší texty, ktoré sa po prekreslení nezmestili. */
  fit(id: string): void;
}

interface Question { item: ThemeItem; opts: ThemeItem[] }
interface Practice { from: string; theme: string; questions: Question[]; at: number; right: number; picked: string | null; phase: 'load' | 'zero' | 'one' | 'ask' | 'done' | 'error'; ids: string[] }

export class LearnScreens {
  private token = 0;
  private playTok = 0;
  private items: ThemeItem[] = [];
  private word: ThemeItem | null = null;
  private selected = '';
  private q: Practice | null = null;
  private last = 0;

  constructor(private h: LearnHost) { this.bind(); setInterval(() => this.tick(), 500); }

  private get l(): Learn { return this.h.profile().learn; }
  get found() { return countFound(this.l, ALL_WORDS); }
  get themeId() {
    const all = this.h.themes();
    return (all.find(e => e.id === this.l.dict.theme) ?? all[0]).id;
  }
  private entry(id: string) { return this.h.themes().find(e => e.id === id)!; }

  /* ---------- zvuk ---------- */
  /** Zastaví zvuk aj front. Volá sa pri odchode, skrytí karty a pred každým novým prehratím. */
  stop() {
    this.playTok++; stopVoice();
    document.querySelectorAll('.p3 .playing').forEach(n => n.classList.remove('playing'));
    this.paintAll(false);
  }
  private say(it: ThemeItem, lang: Lang) { return playWord(it.sound[lang], it.name[lang], lang, this.h.settings.voiceType); }
  private voiceReady() {
    if (vol('voice')) return true;
    this.paintMute(); this.h.toast(t('voiceOff')); return false;
  }
  private missing(lang: Lang) {
    const msg = t('audioMissing', { l: lang.toUpperCase() });
    if (this.h.screen() === 's-word') { $('wMsg').textContent = msg; $('wMsg').hidden = false; } else this.h.toast(msg);
  }
  /** Prehrá jedno slovo a zvýrazní jeho tlačidlo, kým nahrávka naozaj neskončí. */
  private async sayAt(it: ThemeItem, lang: Lang, el: Element | null) {
    this.stop();
    if (!this.voiceReady()) return;
    const tok = this.playTok; el?.classList.add('playing');
    const r = await this.say(it, lang);
    if (tok !== this.playTok) return;
    el?.classList.remove('playing');
    if (r === 'missing') this.missing(lang);
  }
  private async playRows(langs: readonly Lang[]) {
    const it = this.word; if (!it) return;
    this.stop();
    if (!this.voiceReady()) return;
    const tok = this.playTok; $('wMsg').hidden = true; this.paintAll(langs.length > 1);
    for (const l of langs) {
      const row = $('wRows').querySelector(`[data-l="${l}"]`);
      row?.classList.add('playing');
      const r = await this.say(it, l);
      if (tok !== this.playTok) return;
      row?.classList.remove('playing');
      if (r === 'missing') this.missing(l);
      if (r === 'stopped') break; // stíšené počas prehrávania
      if (langs.length > 1) { await new Promise(res => setTimeout(res, r === 'missing' ? 700 : 250)); if (tok !== this.playTok) return; }
    }
    this.paintAll(false);
  }
  private paintAll(on: boolean) {
    const b = $('wAll'); if (b.dataset.on === String(on) && b.dataset.lang === getLang()) return;
    b.dataset.on = String(on); b.dataset.lang = getLang();
    b.innerHTML = `${icon(on ? 'i-stop' : 'i-play')}<span>${esc(t(on ? 'stopAll' : 'playAll'))}</span>`;
    if (this.h.screen() === 's-word') this.h.fit('s-word');
  }
  private paintMute() { document.querySelectorAll<HTMLElement>('[data-mute]').forEach(n => { n.hidden = vol('voice') > 0; }); }

  /* ---------- čas precvičovania ---------- */
  private tick() {
    const now = performance.now(), dt = now - this.last; this.last = now;
    if (this.h.screen() !== 's-practice' || document.hidden || this.h.modalOpen()) return;
    if (this.q && (this.q.phase === 'ask' || this.q.phase === 'one')) addTime(this.l, dt);
  }

  /* ---------- obrazovky ---------- */
  render(id: string) {
    this.paintMute();
    if (id === 's-dict') void this.renderDict();
    if (id === 's-word') this.renderWord();
    if (id === 's-parents') this.renderParents();
    if (id === 's-review') void this.renderReview();
    if (id === 's-practice') this.renderPractice();
  }
  /** Volá sa pred každou zmenou obrazovky. */
  leave(next: string | null) {
    const cur = this.h.screen();
    if (!cur || !['s-dict', 's-word', 's-practice', 's-review'].includes(cur)) return;
    if (cur === 's-dict') this.keepScroll();
    if (next !== cur) this.stop();
  }
  keepScroll() { const g = $('dGrid'); if (g.dataset.theme === this.themeId) this.l.dict = { theme: this.themeId, top: Math.round(g.scrollTop / Math.max(1, g.scrollHeight) * 10000) }; }

  private async renderDict() {
    const e = this.entry(this.themeId), n = this.found, ids = WORD_IDS[e.id] ?? [], tok = ++this.token;
    $('dBar').style.setProperty('--v', String(n / TOTAL_WORDS));
    $('dCount').textContent = t('wordsOf', { n, m: TOTAL_WORDS });
    this.h.petHtml($('dPet'));
    $('dThemeI').innerHTML = themeImg(e.id); $('dThemeN').textContent = this.h.themeLabel(e);
    setAriaLabel($('dTheme'), 'pickThemeNow', { t: this.h.themeLabel(e) });
    const grid = $('dGrid');
    if (grid.dataset.theme !== e.id) { grid.innerHTML = ''; grid.dataset.theme = ''; }
    let items: ThemeItem[];
    try { items = (await loadTheme(e)).items; } catch {
      if (tok !== this.token || this.h.screen() !== 's-dict') return;
      grid.innerHTML = `<div class="dfail" role="alert"><p>${esc(t('offlineNeed'))}</p><button class="mini" id="dRetry">${esc(t('tryAgain'))}</button></div>`;
      $('dRetry').onclick = () => void this.renderDict(); return;
    }
    if (tok !== this.token || this.h.screen() !== 's-dict') return;
    this.items = items;
    const by = new Map(items.map(i => [i.id, i])), f = new Set(this.l.found), wl = this.h.profile().wordLang;
    const order = dictionaryOrder(this.l, ids).filter(i => by.has(i));
    if (!f.has(this.selected) || !by.has(this.selected)) this.selected = order.find(i => f.has(i)) ?? '';
    grid.innerHTML = order.map(id => {
      const it = by.get(id)!;
      if (!f.has(id)) return `<button class="wc lockd" data-lock aria-label="${esc(t('lockedWord'))}"><span class="sil"></span><b class="qm" aria-hidden="true">?</b><img class="lk3" src="${art('lock')}" alt="" draggable="false"></button>`;
      const w = this.h.label(it);
      return `<div class="wc${id === this.selected ? ' sel3' : ''}"><button class="wo" data-w="${id}" aria-label="${esc(t('openWord', { w }))}"><img src="${wordImg(it)}" alt="" loading="lazy" draggable="false"><b lang="${wl}" class="${w.length > 17 ? 'xl' : w.length > 11 ? 'l' : ''}">${esc(w)}</b></button><button class="spk" data-say="${id}" aria-label="${esc(t('listen', { w }))}"><i>${icon('i-spk')}</i></button></div>`;
    }).join('') + (this.l.migrated && !n ? `<p class="note3">${esc(this.sinceText())}</p>` : '');
    grid.dataset.theme = e.id;
    grid.scrollTop = this.l.dict.theme === e.id ? this.l.dict.top / 10000 * grid.scrollHeight : 0;
  }

  private renderWord() {
    const it = this.word; if (!it) return;
    $<HTMLImageElement>('wImg').src = wordImg(it);
    $('wMsg').hidden = true;
    $('wRows').innerHTML = LANGS.map(l => {
      const w = l === 'sk' ? cap(it.name[l]) : it.name[l];
      return `<button class="wrow" data-l="${l}" aria-label="${l.toUpperCase()}. ${esc(t('listen', { w }))}"><svg class="flag" aria-hidden="true"><use href="#f-${l}"/></svg><i class="cd">${l.toUpperCase()}</i><b lang="${l}" class="${w.length > 19 ? 'xl' : w.length > 13 ? 'l' : ''}">${esc(w)}</b><span class="sp3"><i>${icon('i-spk')}</i><svg class="wv" viewBox="0 0 24 40" aria-hidden="true"><path d="M3 12a11 11 0 0 1 0 16"/><path d="M11 5a21 21 0 0 1 0 30"/></svg></span></button>`;
    }).join('');
    this.paintAll(false);
  }

  private sinceText() {
    const [y, m, d] = this.l.since.split('-').map(Number);
    return t('sinceUpdate', { d: new Intl.DateTimeFormat(getLang(), { dateStyle: 'medium' }).format(new Date(y, m - 1, d)) });
  }
  private timeText() {
    const m = Math.floor(this.l.playMs / 60000);
    return m < 60 ? t('minutes', { m: m === 0 && this.l.playMs >= 1000 ? '< 1' : m }) : t('hoursMin', { h: Math.floor(m / 60), m: m % 60 });
  }
  private renderParents() {
    const p = this.h.profile(), n = this.found, pc = percent(n, TOTAL_WORDS), a = this.h.avatar(), acc = accuracy(this.l);
    $('rAv').innerHTML = a.html; $('rAv').style.setProperty('--av', a.color); $('rNick').textContent = p.nick;
    $('rPct').textContent = pct(pc); $('rArc').setAttribute('stroke-dasharray', `${pc} 100`); $('rArc').style.display = pc ? '' : 'none';
    setAriaLabel($('rDonut'), 'ariaWordsOf', { n, m: TOTAL_WORDS });
    $('rFound').textContent = `${n} / ${TOTAL_WORDS}`;
    $('rAccN').textContent = acc === null ? '—' : pct(acc); $('rTimeN').textContent = this.timeText();
    $('rList').innerHTML = this.h.themes().map(e => {
      const ids = WORD_IDS[e.id] ?? [], k = countFound(this.l, ids);
      return { e, k, n: ids.length, v: percent(k, ids.length) };
    }).sort((x, y) => y.v - x.v || y.k - x.k).map(({ e, k, n, v }) => // najďalej pokročilé témy hore, ako v predlohe
      `<div class="rrow">${themeImg(e.id)}<b>${esc(this.h.themeLabel(e))}</b><span>${k} / ${n}</span><div class="tbar ${THEME_COLOR[e.id] ?? 'b'}"><i style="width:${v}%"></i></div><em>${esc(pct(v))}</em></div>`).join('') + (this.l.migrated ? `<p class="note3">${esc(this.sinceText())}</p>` : '');
  }

  /* ---------- opakovanie ---------- */
  private async wordsById(ids: string[]): Promise<ThemeItem[]> {
    const themes = [...new Set(ids.map(themeOfWord))].filter((x): x is string => !!x && !!this.entry(x));
    const loaded = await Promise.allSettled(themes.map(id => loadTheme(this.entry(id))));
    const by = new Map(loaded.flatMap(r => r.status === 'fulfilled' ? r.value.items : []).map(i => [i.id, i]));
    return ids.map(i => by.get(i)).filter((i): i is ThemeItem => !!i);
  }
  private async renderReview() {
    const ids = reviewIds(this.l, ALL_WORDS), tok = ++this.token, box = $('vList');
    $('vPractice').hidden = !ids.length;
    if (!ids.length) { box.innerHTML = `<div class="praise"><img src="${art('star')}" alt="" draggable="false"><p>${esc(t('reviewEmpty'))}</p></div>`; return; }
    const items = await this.wordsById(ids);
    if (tok !== this.token || this.h.screen() !== 's-review') return;
    this.items = items; $('vPractice').hidden = !items.length;
    box.innerHTML = items.length ? items.map(it => {
      const w = this.h.label(it);
      return `<div class="vrow"><img src="${wordImg(it)}" alt="" draggable="false"><b lang="${this.h.profile().wordLang}" class="${w.length > 17 ? 'xl' : w.length > 11 ? 'l' : ''}">${esc(w)}</b><button class="spk" data-say="${it.id}" aria-label="${esc(t('listen', { w }))}"><i>${icon('i-spk')}</i></button></div>`;
    }).join('') : `<div class="praise" role="alert"><p>${esc(t('offlineNeed'))}</p></div>`;
  }

  /* ---------- precvičovanie ---------- */
  private async startPractice(from: string, ids: string[], theme: string) {
    const q: Practice = this.q = { from, theme, ids, questions: [], at: 0, right: 0, picked: null, phase: ids.length ? 'load' : 'zero' };
    this.h.show('s-practice');
    if (!ids.length) return;
    // Ponuka obrázkov: objavené slová tých istých tém.
    const themes = new Set(ids.map(themeOfWord));
    const pool = await this.wordsById(this.l.found.filter(i => themes.has(themeOfWord(i))));
    if (this.q !== q) return;
    const wl = this.h.profile().wordLang, items = pool.filter(i => ids.includes(i.id));
    if (!items.length) q.phase = 'error';
    else {
      q.questions = shuffle(items).map(item => {
        const others: ThemeItem[] = [];
        for (const o of shuffle(pool)) if (others.length < 3 && o.id !== item.id && !sameWord(o, item, wl) && !others.some(x => sameWord(x, o, wl))) others.push(o);
        return { item, opts: shuffle([item, ...others]) };
      });
      q.phase = q.questions.every(x => x.opts.length < 2) ? 'one' : 'ask';
      if (q.phase === 'ask') q.questions = q.questions.filter(x => x.opts.length > 1);
    }
    if (this.h.screen() !== 's-practice') return;
    this.renderPractice(); this.sayQuestion();
  }
  private sayQuestion() {
    const q = this.q; if (!q || (q.phase !== 'ask' && q.phase !== 'one') || !vol('voice')) return;
    void this.sayAt(q.questions[q.at].item, this.h.profile().wordLang, $('qBody').querySelector('.qword'));
  }
  private renderPractice() { this.paintPractice(); this.h.fit('s-practice'); }
  private paintPractice() {
    const q = this.q, b = $('qBody'); if (!q) return;
    const wl = this.h.profile().wordLang, mute = vol('voice') ? '' : `<p class="vmute"><span>${esc(t('voiceOff'))}</span><button type="button" class="mini" data-unmute>${esc(t('voiceOn'))}</button></p>`;
    const panel = (img: string, title: string, text: string, btns: string) => `<div class="cardw qpanel"><img src="${img}" alt="" draggable="false"><h4>${esc(title)}</h4><p>${esc(text)}</p></div><div class="qbtns">${btns}</div>`;
    const btn = (act: string, cls: string, key: string, ic = '') => `<button class="gbtn ${cls}" data-act="${act}">${ic}<span>${esc(t(key))}</span></button>`;
    if (q.phase === 'load') { b.innerHTML = `<p class="qwait" role="status">${esc(t('loadingPic'))}</p>`; return; }
    if (q.phase === 'error') { b.innerHTML = panel(art('book'), t('practiceT'), t('offlineNeed'), btn('retry', 'green', 'tryAgain')); return; }
    if (q.phase === 'zero') { b.innerHTML = panel(art('lupa'), t('qZeroT'), t('qZero'), btn('play', 'green', 'goPlay', icon('i-play'))); return; }
    if (q.phase === 'done') { b.innerHTML = panel(art('star'), t('qDone'), t('qScore', { r: q.right, a: q.questions.length }), btn('again', 'green', 'qAgain') + btn('back', 'blue', 'ariaBack')); return; }
    const { item, opts } = q.questions[q.at], w = this.h.label(item);
    const word = `<button class="qword" data-act="say" aria-label="${esc(t('listen', { w }))}"><b lang="${wl}" class="${w.length > 17 ? 'xl' : w.length > 11 ? 'l' : ''}">${esc(w)}</b><span class="sp3"><i>${icon('i-spk')}</i></span></button>`;
    if (q.phase === 'one') { b.innerHTML = `<div class="cardw qpanel"><img src="${wordImg(item)}" alt="" draggable="false"><h4>${esc(t('qOneT'))}</h4><p>${esc(t('qOne'))}</p></div><div class="qbtns">${word}${mute}</div>`; return; }
    const ok = q.picked === item.id;
    b.innerHTML = `<div class="qtop"><p class="qn">${esc(t('qOf', { n: q.at + 1, m: q.questions.length }))}</p>${word}${mute}<p class="qmsg${q.picked ? ok ? ' ok' : ' no' : ''}" role="status">${esc(t(q.picked ? ok ? 'qRight' : 'qWrong' : 'qListen'))}</p>
      <div class="qnext">${q.picked ? btn('next', 'green', 'qNext') : ''}</div></div>
      <div class="qopts n${opts.length}">${opts.map((o, i) => `<button class="qo${q.picked ? o.id === item.id ? ' good' : o.id === q.picked ? ' bad' : ' off' : ''}" data-o="${esc(o.id)}" ${q.picked ? 'disabled' : ''} aria-label="${esc(q.picked ? this.h.label(o) : t('qPic', { n: i + 1 }))}"><img src="${wordImg(o)}" alt="" draggable="false">${q.picked && o.id === item.id ? '<em aria-hidden="true">✓</em>' : q.picked === o.id ? '<em aria-hidden="true">✕</em>' : ''}</button>`).join('')}</div>`;
  }
  private pick(id: string) {
    const q = this.q; if (!q || q.phase !== 'ask' || q.picked) return; // počíta sa iba prvá odpoveď
    const it = q.questions[q.at].item, ok = id === it.id;
    q.picked = id; if (ok) q.right++;
    answer(this.l, it.id, ok); this.h.save();
    if (ok) sfx.ok(); else sfx.bad();
    this.renderPractice();
    $('qBody').querySelector<HTMLElement>('[data-act=next]')?.focus({ preventScroll: true });
  }
  private act(a: string) {
    const q = this.q; if (!q) return;
    if (a === 'say') { void this.sayAt(q.questions[q.at].item, this.h.profile().wordLang, $('qBody').querySelector('.qword')); return; }
    sfx.tap();
    if (a === 'next') {
      if (!q.picked) return;
      q.picked = null;
      if (q.at + 1 < q.questions.length) q.at++; else q.phase = 'done';
      this.renderPractice(); this.sayQuestion();
    }
    if (a === 'again' || a === 'retry') void this.startPractice(q.from, q.from === 's-review' ? reviewIds(this.l, ALL_WORDS).length ? reviewIds(this.l, ALL_WORDS) : q.ids : q.ids, q.theme);
    if (a === 'back') this.h.show(q.from);
    if (a === 'play') this.h.play(q.theme);
  }

  /* ---------- okná ---------- */
  private openPick() {
    sfx.tap(); this.stop(); this.keepScroll();
    $('pickList').innerHTML = this.h.themes().map(e => {
      const ids = WORD_IDS[e.id] ?? [], on = e.id === this.themeId;
      return `<button data-p="${e.id}" aria-pressed="${on}"${on ? ' data-dialog-focus' : ''}>${themeImg(e.id)}<b>${esc(this.h.themeLabel(e))}</b><span>${countFound(this.l, ids)} / ${ids.length}</span></button>`;
    }).join('');
    $('pick').classList.add('on');
  }
  private info(title: string, text: string) {
    sfx.tap(); $('infoT').textContent = t(title); $('infoP').textContent = text; $('info').classList.add('on');
  }

  private bind() {
    const click = (id: string, f: () => void) => { $(id).onclick = f; };
    click('dBack', () => { sfx.tap(); this.h.show('s-home'); });
    click('wBack', () => { sfx.tap(); this.h.show('s-dict'); });
    click('rBack', () => { sfx.tap(); this.h.show('s-me'); });
    click('vBack', () => { sfx.tap(); this.h.show('s-parents'); });
    click('qBack', () => { sfx.tap(); this.h.show(this.q?.from ?? 's-dict'); });
    click('dTheme', () => this.openPick());
    click('pickNo', () => { sfx.tap(); $('pick').classList.remove('on'); });
    click('infoOk', () => { sfx.tap(); $('info').classList.remove('on'); });
    $('pickList').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-p]'); if (!b) return;
      sfx.tap(); $('pick').classList.remove('on');
      if (b.dataset.p !== this.themeId) { this.l.dict = { theme: b.dataset.p!, top: 0 }; this.selected = ''; this.h.save(); void this.renderDict(); this.h.fit('s-dict'); }
    };
    $('dGrid').onclick = e => {
      const n = e.target as HTMLElement, s = n.closest<HTMLElement>('[data-say]'), w = n.closest<HTMLElement>('[data-w]');
      if (n.closest('[data-lock]')) { sfx.tap(); this.h.toast(t('lockedHint')); return; }
      if (s) { const it = this.items.find(i => i.id === s.dataset.say); if (it) void this.sayAt(it, this.h.profile().wordLang, s); return; }
      if (!w) return;
      this.word = this.items.find(i => i.id === w.dataset.w) ?? null; if (!this.word) return;
      this.selected = this.word.id; sfx.tap(); this.h.show('s-word');
    };
    $('vList').onclick = e => {
      const s = (e.target as HTMLElement).closest<HTMLElement>('[data-say]'), it = s && this.items.find(i => i.id === s.dataset.say);
      if (it) void this.sayAt(it, this.h.profile().wordLang, s);
    };
    $('wRows').onclick = e => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-l]'); if (!b) return;
      const again = b.classList.contains('playing'); if (again) { this.stop(); return; }
      void this.playRows([b.dataset.l as Lang]);
    };
    click('wAll', () => { if ($('wAll').dataset.on === 'true') { this.stop(); return; } void this.playRows(LANGS); });
    click('dPractice', () => { sfx.tap(); this.keepScroll(); const id = this.themeId, f = new Set(this.l.found); void this.startPractice('s-dict', (WORD_IDS[id] ?? []).filter(i => f.has(i)), id); });
    click('vPractice', () => { sfx.tap(); void this.startPractice('s-review', reviewIds(this.l, ALL_WORDS), this.themeId); });
    click('rReview', () => { sfx.tap(); this.h.show('s-review'); });
    click('rAcc', () => this.info('accuracy', t('accuracyInfo') + ' ' + (this.l.asked ? t('accuracyCount', { r: this.l.right, a: this.l.asked }) : t('accuracyNone'))));
    click('rTime', () => this.info('playTime', t('playTimeInfo')));
    $('qBody').onclick = e => {
      const n = e.target as HTMLElement, o = n.closest<HTMLElement>('[data-o]'), a = n.closest<HTMLElement>('[data-act]');
      if (o) this.pick(o.dataset.o!); else if (a) this.act(a.dataset.act!);
    };
    document.addEventListener('click', e => {
      if (!(e.target as HTMLElement).closest?.('[data-unmute]')) return;
      this.h.settings.mute.voice = false; if (!this.h.settings.voice) this.h.settings.voice = 90;
      refreshVolumes(); this.h.saveSet(); sfx.ok(); this.paintMute();
      if (this.h.screen() === 's-practice') this.renderPractice();
    });
  }
}
