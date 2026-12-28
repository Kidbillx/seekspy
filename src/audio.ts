import { resource } from './release';
/** Zvuky: efekty (syntetizované), hudba tém (MP3 slučka) a výslovnosť slov (nahraté MP3). */
import type { Settings, Lang, Voice } from './save/profile';

let ac: AudioContext | null = null;
let musicGain: GainNode | null = null;
let settings: Settings;

export function initAudio(s: Settings) {
  settings = s;
  const unlock = () => { ctx(); ac?.resume(); };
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
    if (wantMusic) playMusic(wantMusic);
  }
  return ac;
}

export function refreshVolumes() {
  if (musicGain) musicGain.gain.value = vol('music') * 0.5;
  if (!vol('voice')) stopVoice();
  else if (voiceEl) voiceEl.volume = vol('voice');
}

function tone(f: number, d: number, type: OscillatorType = 'sine', v = 0.15, at = 0) {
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
const buffers = new Map<string, Promise<AudioBuffer | null>>();
let current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let currentUrl = '';
let wantMusic = '';

function loadBuffer(url: string) {
  let p = buffers.get(url);
  if (!p) {
    p = fetch(resource(url)).then(r => r.arrayBuffer()).then(b => new Promise<AudioBuffer>((ok, no) => ctx().decodeAudioData(b, ok, no))).catch(() => null);
    buffers.set(url, p);
  }
  return p;
}

/** Plynulo prepne hudbu na inú skladbu (slučka bez medzery). */
export function playMusic(url: string) {
  wantMusic = url;
  if (!ac || url === currentUrl) return;
  currentUrl = url;
  const old = current; current = null;
  if (old) { old.gain.gain.setTargetAtTime(0, ac.currentTime, 0.25); setTimeout(() => { try { old.src.stop(); } catch { /* už stojí */ } }, 1500); }
  loadBuffer(url).then(buf => {
    if (!buf || !ac || !musicGain || currentUrl !== url) return;
    const src = ac.createBufferSource(), gain = ac.createGain();
    src.buffer = buf; src.loop = true;
    gain.gain.setValueAtTime(0, ac.currentTime);
    gain.gain.linearRampToValueAtTime(1, ac.currentTime + 0.8);
    src.connect(gain).connect(musicGain);
    src.start();
    current = { src, gain };
  });
}

/* ---- výslovnosť ---- */
let voiceEl: HTMLAudioElement | null = null;
let voiceRequest = 0;

function stopVoice() {
  ++voiceRequest; // aj oneskorené zlyhanie predchádzajúceho MP3 je už neplatné
  voiceEl?.pause();
  voiceEl = null;
  try { speechSynthesis.cancel(); } catch { /* bez syntézy */ }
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

export function sayWord(soundTemplate: string | undefined, text: string, lang: Lang, voice: Voice) {
  stopVoice();
  if (!vol('voice')) return;
  const request = voiceRequest;
  let fallbackUsed = false;
  const fallback = () => {
    if (request !== voiceRequest || fallbackUsed || !vol('voice')) return;
    fallbackUsed = true;
    voiceEl?.pause(); voiceEl = null;
    speakLocally(text, lang);
  };
  const path = wordAudioPath(soundTemplate, lang, voice);
  if (!path) return fallback();
  try {
    const a = new Audio(resource(path));
    a.volume = vol('voice');
    a.preservesPitch = true;
    a.playbackRate = settings.rate < 1 ? 0.8 : 1;
    a.addEventListener('error', fallback, { once: true });
    voiceEl = a;
    Promise.resolve(a.play()).catch(fallback);
  } catch { fallback(); }
}

function speakLocally(text: string, lang: Lang) {
  try {
    const voice = localVoice(speechSynthesis.getVoices(), lang);
    if (!voice || !vol('voice')) return; // bez lokálneho hlasu sa slovo zobrazí textom
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice; // explicitne lokálny hlas, nikdy výber poskytovateľa prehliadačom
    u.lang = voice.lang; u.volume = vol('voice'); u.rate = settings.rate;
    speechSynthesis.speak(u);
  } catch { /* bez syntézy; text slova ostáva dostupný */ }
}
