import { resource } from './release';
import { MusicLoop } from './music-loop';
/** Zvuky: efekty (syntetizované), hudba tém (MP3 slučka) a výslovnosť slov (nahraté MP3). */
import type { Settings, Lang, Voice } from './save/profile';

let ac: AudioContext | null = null;
let musicGain: GainNode | null = null;
let music: MusicLoop | null = null;
let wantMusic = '';
let settings: Settings;
let audioHidden = false;

export function initAudio(s: Settings) {
  settings = s;
  const unlock = () => { if (!audioHidden) { ctx(); void ac?.resume().catch(() => {}); } };
  addEventListener('pointerdown', unlock, { once: true });
  addEventListener('keydown', unlock, { once: true });
}

export const vol = (ch: 'music' | 'sfx' | 'voice') => (settings.mute[ch] ? 0 : settings[ch] / 100);

function ctx(): AudioContext {
  if (!ac) {
    ac = new AudioContext();
    musicGain = ac.createGain();
    musicGain.gain.value = vol('music') * 0.5;
    musicGain.connect(ac.destination);
    const audio = ac;
    music = new MusicLoop(audio, musicGain, async (url, signal) => {
      const response = await fetch(resource(url), { signal });
      if (!response.ok) throw new Error('Music unavailable');
      const bytes = await response.arrayBuffer();
      if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
      return audio.decodeAudioData(bytes);
    });
    if (wantMusic) music.choose(wantMusic);
  }
  return ac;
}

export function refreshVolumes() {
  if (musicGain) musicGain.gain.value = vol('music') * 0.5;
  if (!vol('voice')) stopVoice();
  else if (voiceEl) voiceEl.volume = vol('voice');
}

function tone(f: number, d: number, type: OscillatorType = 'sine', v = 0.15, at = 0) {
  if (audioHidden) return;
  try {
    const a = ctx();
    v *= vol('sfx');
    if (!v) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + d);
  } catch { /* zvuk nie je dostupný */ }
}

export const sfx = {
  found: (k = '') => {
    if (k === 'bell') { tone(1175, 0.4, 'sine', 0.14); tone(1760, 0.5, 'sine', 0.1, 0.08); }
    else if (k === 'pop') { tone(300, 0.08, 'sine', 0.16); tone(700, 0.1, 'sine', 0.14, 0.06); }
    else if (k === 'harp') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'sine', 0.1, i * 0.06));
    else { tone(880, 0.15); tone(1320, 0.25, 'sine', 0.15, 0.1); }
  },
  ok: () => { tone(880, 0.15); tone(1320, 0.25, 'sine', 0.15, 0.1); },
  bad: () => tone(140, 0.3, 'square', 0.08),
  tap: () => tone(600, 0.05, 'triangle', 0.08),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, i * 0.12)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.18)),
  fanfare: () => {
    ([[392, 0, 0.14], [392, 0.16, 0.14], [392, 0.32, 0.14], [523, 0.5, 0.5], [466, 1.05, 0.22], [523, 1.3, 0.22], [659, 1.55, 0.8]] as const)
      .forEach(([f, t, d]) => { tone(f, d, 'sawtooth', 0.06, t); tone(f * 2, d, 'triangle', 0.07, t); });
    [523, 659, 784, 1047].forEach(f => tone(f, 1.2, 'triangle', 0.06, 1.55));
  },
};

export function buzz(ms: number) { if (settings.vibration && navigator.vibrate) navigator.vibrate(ms); }

/* ---- hudba ---- */
/** Plynulo prepne hudbu na inú skladbu (slučka bez medzery). */
export function playMusic(url: string) {
  wantMusic = url;
  music?.choose(url);
}

/** Skrytá stránka nesmie hrať. Suspend zachová pozíciu hudobnej slučky aj nastavenie hlasitosti. */
export function setAudioHidden(hidden: boolean) {
  audioHidden = hidden;
  if (hidden) { stopVoice(); void ac?.suspend().catch(() => {}); }
  else void ac?.resume().catch(() => {});
}

/* ---- výslovnosť ---- */
let voiceEl: HTMLAudioElement | null = null;
let voiceRequest = 0;

export function stopVoice() {
  ++voiceRequest; // aj oneskorené zlyhanie predchádzajúceho MP3 je už neplatné
  voiceEl?.pause();
  voiceEl = null;
  try { speechSynthesis.cancel(); } catch { /* bez syntézy */ }
  const done = voiceDone; voiceDone = null; done?.('stopped');
}

/** Hra načítava výlučne svoje súbory výslovnosti pre zvolený jazyk. */
export function wordAudioPath(template: string | undefined, lang: Lang, voice: Voice): string | null {
  const prefix = `audio/{hlas}/${lang}/`;
  if (!template?.startsWith(prefix) || !/^[\p{L}\p{N}_-]+\.mp3$/u.test(template.slice(prefix.length))) return null;
  return template.replace('{hlas}', voice);
}

const BCP: Record<Lang, string> = { sk: 'sk-SK', en: 'en-GB', de: 'de-DE', es: 'es-ES', fr: 'fr-FR' };
/** Nikdy nepouži implicitný systémový hlas, vzdialený hlas ani iný jazyk. */
export function localVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | undefined {
  const norm = (v: string) => v.toLowerCase().replace(/_/g, '-');
  const valid = voices.filter(v => v.localService === true && norm(v.lang).split('-')[0] === lang);
  return valid.find(v => norm(v.lang) === norm(BCP[lang])) ?? valid[0];
}

/** Výsledok prehratia: dohrané, prerušené (iným zvukom, odchodom, stíšením) alebo nahrávka nie je dostupná. */
export type PlayEnd = 'ended' | 'stopped' | 'missing';
let voiceDone: ((r: PlayEnd) => void) | null = null;

export function sayWord(soundTemplate: string | undefined, text: string, lang: Lang, voice: Voice) { void playWord(soundTemplate, text, lang, voice); }

/** Prehrá slovo a povie, kedy naozaj skončilo. Nikdy nezostane visieť. */
export function playWord(soundTemplate: string | undefined, text: string, lang: Lang, voice: Voice): Promise<PlayEnd> {
  stopVoice();
  if (audioHidden || !vol('voice')) return Promise.resolve('stopped');
  const request = voiceRequest;
  return new Promise(resolve => {
    let guard: ReturnType<typeof setTimeout> | undefined;
    const done = (r: PlayEnd) => { clearTimeout(guard); if (voiceDone === done) voiceDone = null; resolve(r); };
    voiceDone = done;
    const limit = (ms: number, then: () => void) => { clearTimeout(guard); guard = setTimeout(() => { if (request === voiceRequest) then(); }, ms); };
    let fallbackUsed = false;
    const fallback = () => {
      if (request !== voiceRequest || fallbackUsed) return;
      fallbackUsed = true;
      voiceEl?.pause(); voiceEl = null;
      limit(8000, () => done('missing'));
      if (!speakLocally(text, lang, () => done('ended'), () => done('missing'))) done('missing');
    };
    const path = wordAudioPath(soundTemplate, lang, voice);
    if (!path) return fallback();
    try {
      const a = new Audio(resource(path));
      a.volume = vol('voice');
      a.preservesPitch = true;
      a.playbackRate = settings.rate < 1 ? 0.8 : 1;
      a.addEventListener('error', fallback, { once: true });
      a.addEventListener('ended', () => { if (request === voiceRequest) done('ended'); }, { once: true });
      voiceEl = a;
      limit(12000, fallback); // zaseknuté sťahovanie
      Promise.resolve(a.play()).catch(fallback);
    } catch { fallback(); }
  });
}

function speakLocally(text: string, lang: Lang, ended: () => void, failed: () => void): boolean {
  try {
    const voice = localVoice(speechSynthesis.getVoices(), lang);
    if (!voice || !vol('voice')) return false; // bez lokálneho hlasu sa slovo zobrazí textom
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; // explicitne lokálny hlas, nikdy výber poskytovateľa prehliadačom
    u.lang = voice.lang; u.volume = vol('voice'); u.rate = settings.rate;
    u.onend = ended; u.onerror = failed;
    speechSynthesis.speak(u);
    return true;
  } catch { return false; /* bez syntézy; text slova ostáva dostupný */ }
}
