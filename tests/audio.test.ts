import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initAudio, localVoice, refreshVolumes, sayWord, wordAudioPath, setAudioHidden } from '../src/audio';
import { defaultSettings, LANGS, type Lang, type Settings } from '../src/save/profile';

const voice = (lang: string, localService: unknown, name = lang) => ({ lang, localService, name }) as SpeechSynthesisVoice;
const mp3 = 'audio/{hlas}/sk/vianoce-stromček.mp3';
const speech = { cancel: vi.fn(), speak: vi.fn(), getVoices: vi.fn<() => SpeechSynthesisVoice[]>() };
const players: FakeAudio[] = [];
class FakeAudio {
  volume = 0; preservesPitch = false; playbackRate = 1;
  error?: () => void;
  pause = vi.fn();
  reject!: (e: Error) => void;
  play = vi.fn(() => new Promise<void>((_, reject) => { this.reject = reject; }));
  addEventListener(_type: string, listener: () => void) { this.error = listener; }
  constructor(public url: string) { players.push(this); }
}
class FakeUtterance { voice?: SpeechSynthesisVoice; lang?: string; volume?: number; rate?: number; constructor(public text: string) {} }
let settings: Settings;
const flush = () => Promise.resolve();

beforeEach(() => {
  vi.clearAllMocks(); players.length = 0;
  vi.stubGlobal('Audio', FakeAudio); vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('speechSynthesis', speech); vi.stubGlobal('addEventListener', vi.fn());
  speech.getVoices.mockReturnValue([]);
  settings = defaultSettings(); initAudio(settings);
});
afterEach(() => { setAudioHidden(false); settings.mute.voice = true; refreshVolumes(); vi.unstubAllGlobals(); });

describe('výslovnosť a súkromie', () => {
  it('vyberie len explicitne lokálny hlas rovnakého jazyka', () => {
    const preferred = voice('en-GB', true), local = voice('en-US', true), remote = voice('en-GB', false), unknown = voice('en-GB', undefined);
    expect(localVoice([remote, unknown, local, preferred], 'en')).toBe(preferred);
    expect(localVoice([remote, local], 'en')).toBe(local);
    expect(localVoice([remote, unknown, voice('de-DE', true)], 'en')).toBeUndefined();
  });
  it.each(LANGS)('MP3 má prednosť a rešpektuje oba hlasy, jazyk %s', (lang: Lang) => {
    for (const v of ['dievca', 'chlapec'] as const) {
      sayWord(`audio/{hlas}/${lang}/vianoce-stromček.mp3`, 'slovo', lang, v);
      expect(players.at(-1)?.url).toBe(`audio/${v}/${lang}/vianoce-stromček.mp3`);
    }
    expect(speech.speak).not.toHaveBeenCalled();
  });
  it('pri chybe MP3 použije zvolený lokálny hlas a nezdvojí syntézu', async () => {
    const selected = voice('sk-SK', true); speech.getVoices.mockReturnValue([voice('sk-SK', false), selected]);
    sayWord(mp3, 'stromček', 'sk', 'dievca'); players[0].reject(new Error('missing')); await flush();
    players[0].error?.(); expect(speech.speak).toHaveBeenCalledTimes(1);
    expect(speech.speak).toHaveBeenCalledWith(expect.objectContaining({ text: 'stromček', voice: selected, lang: 'sk-SK' }));
  });
  it.each([{voices:[]}, {voices:[voice('sk-SK', false)]}, {voices:[voice('sk-SK', undefined)]}, {voices:[voice('en-GB', true)]}])('bez vhodného lokálneho hlasu nesyntetizuje', async ({voices}) => {
    speech.getVoices.mockReturnValue(voices);
    sayWord(mp3, 'stromček', 'sk', 'dievca'); players[0].reject(new Error('missing')); await flush();
    expect(speech.speak).not.toHaveBeenCalled();
  });
  it('bez MP3 použije lokálny hlas, nie vzdialený', () => {
    speech.getVoices.mockReturnValue([voice('fr-FR', false)]);
    sayWord(undefined, 'sapin', 'fr', 'chlapec'); expect(speech.speak).not.toHaveBeenCalled();
    const selected = voice('fr-CA', true); speech.getVoices.mockReturnValue([selected]);
    sayWord(undefined, 'sapin', 'fr', 'chlapec'); expect(speech.speak).toHaveBeenCalledWith(expect.objectContaining({voice:selected}));
  });
  it('odmietne externé, chybné a priečnikové cesty MP3', () => {
    expect(wordAudioPath(mp3, 'sk', 'chlapec')).toBe('audio/chlapec/sk/vianoce-stromček.mp3');
    for (const path of ['https://example.invalid/a.mp3','//example.invalid/a.mp3','audio/{hlas}/sk/../x.mp3','audio/{hlas}/en/word.mp3','audio/{hlas}/sk/a%2fb.mp3','audio/{hlas}/sk/x.mp3?tracking=1']) {
      expect(wordAudioPath(path, 'sk', 'dievca')).toBeNull();
      sayWord(path, 'slovo', 'sk', 'dievca');
    }
    expect(players).toHaveLength(0); expect(speech.speak).not.toHaveBeenCalled();
  });
  it('neskoré zlyhanie starého MP3 nesmie prerušiť nové slovo', async () => {
    speech.getVoices.mockReturnValue([voice('sk-SK', true)]);
    sayWord(mp3, 'prvé', 'sk', 'dievca'); const old = players[0];
    sayWord(mp3, 'druhé', 'sk', 'dievca'); old.error?.(); old.reject(new Error('old')); await flush();
    expect(old.pause).toHaveBeenCalled(); expect(speech.speak).not.toHaveBeenCalled(); expect(players[1].pause).not.toHaveBeenCalled();
  });
  it('stíšenie zastaví MP3 aj syntézu, nedovolí neskorý fallback', async () => {
    speech.getVoices.mockReturnValue([voice('sk-SK', true)]);
    sayWord(mp3, 'stromček', 'sk', 'dievca'); const old = players[0];
    settings.mute.voice = true; refreshVolumes(); old.reject(new Error('mute')); old.error?.(); await flush();
    expect(old.pause).toHaveBeenCalled(); expect(speech.cancel).toHaveBeenCalled(); expect(speech.speak).not.toHaveBeenCalled();
    sayWord(undefined, 'ďalšie', 'sk', 'dievca'); expect(speech.speak).not.toHaveBeenCalled();
  });
  it('skrytie zastaví aktuálnu nahrávku, zakáže fallback aj nové slová, po návrate sa dá hovoriť', async () => {
    speech.getVoices.mockReturnValue([voice('sk-SK', true)]);
    sayWord(mp3, 'stromček', 'sk', 'dievca'); const old = players[0];
    setAudioHidden(true); old.reject(new Error('hidden')); old.error?.(); await flush();
    expect(old.pause).toHaveBeenCalled(); expect(speech.speak).not.toHaveBeenCalled();
    sayWord(mp3, 'darček', 'sk', 'dievca'); expect(players).toHaveLength(1);
    setAudioHidden(false); sayWord(mp3, 'darček', 'sk', 'dievca'); expect(players).toHaveLength(2);
  });
  it('nastavenie hlasitosti a pomalšieho prednesu MP3 funguje', () => {
    settings.voice = 60; settings.rate = 0.8; sayWord(mp3, 'stromček', 'sk', 'dievca');
    expect(players[0].volume).toBe(0.6); expect(players[0].playbackRate).toBe(0.8);
    settings.voice = 20; refreshVolumes(); expect(players[0].volume).toBe(0.2);
  });
});
