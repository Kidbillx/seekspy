/** Kontrola prezývky: dĺžka, vulgarizmy (sk, cs, en, de, es, fr) a tvar „Meno Priezvisko“. */
export type NickCheck = 'short' | 'bad' | 'realname' | 'ok';

// Dlhé kmene sa hľadajú na začiatku slova, krátke musia byť celé slovo (aby sa nezachytili nevinné mená).
const STEMS = [
  'kokot', 'kurva', 'kurvy', 'pojeb', 'jebat', 'jebe', 'jeban', 'chuj', 'debil', 'zasran', 'srac', 'hovno',
  'fuck', 'shit', 'bitch', 'cunt', 'pussy', 'asshole', 'nigg', 'whore', 'slut', 'porn', 'bastard',
  'scheiss', 'arsch', 'ficken', 'fick', 'hure', 'schlampe', 'wichs', 'fotze',
  'mierda', 'joder', 'cabron', 'puta', 'puto', 'verga', 'pendej', 'coger',
  'merde', 'putain', 'connard', 'salope', 'enculer', 'nique', 'pute',
];
const EXACT = ['pica', 'pico', 'dick', 'cock', 'fag', 'sex', 'xxx', 'kurv', 'jeb', 'cono', 'bite', 'cul', 'tits', 'anal', 'penis', 'vagina', 'nazi'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };

/** Malé písmená bez diakritiky, číslice a znaky nahradené podobnými písmenami. */
export function normalizeNick(s: string): string {
  return s.replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[01345 7@$!]/g, c => (c === ' ' ? ' ' : LEET[c] ?? c));
}

export function checkNick(raw: string): NickCheck {
  const nick = raw.trim();
  if (nick.length < 3) return 'short';
  const norm = normalizeNick(nick);
  const tokens = norm.split(/[^a-z]+/).filter(Boolean);
  const joined = tokens.join('');
  const hit = (w: string) => STEMS.some(s => w.startsWith(s)) || EXACT.includes(w);
  if (tokens.some(hit) || hit(joined)) return 'bad';
  if (/^\p{Lu}\p{Ll}+\s+\p{Lu}\p{Ll}+$/u.test(nick)) return 'realname';
  return 'ok';
}
