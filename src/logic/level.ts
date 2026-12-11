/** Priebeh jedného levelu: čas, bubliny, zásahy, chyby, blokovanie, lupa, +15 s a štít. */
import { LOCK_EVERY, LOCK_SECONDS, EXTRA_TIME_AT, EXTRA_TIME_SECONDS, starsFor } from './rules';
import type { Rng } from './random';

export type LevelState = 'ready' | 'running' | 'paused' | 'won' | 'lost';

export interface LevelOptions {
  /** Predmety levelu v poradí, v akom idú do bublín (už zamiešané). */
  items: readonly string[];
  bubbles: number;
  timeLimit: number;
  special?: boolean;
  /** Hráč má štít: prvá chyba v leveli sa nepočíta. */
  shield?: boolean;
  /** Hráč má +15 s: dá sa použiť raz, keď ostáva najviac 10 s. */
  extraTime?: boolean;
  /** Hráč má aspoň 1 lupu. */
  magnifier?: boolean;
}

export type TapResult =
  | { kind: 'hit'; id: string; won: boolean; replacedBy: string | null }
  | { kind: 'miss'; errors: number; locked: boolean }
  | { kind: 'shield' }
  | { kind: 'locked' }
  | { kind: 'ignored' };

export interface LevelResult { won: boolean; stars: 0 | 1 | 2 | 3; timeLeft: number; errors: number; found: number; total: number; magnifierUsed: boolean; shieldUsed: boolean; extraTimeUsed: boolean }

export class LevelRun {
  readonly total: number;
  state: LevelState = 'ready';
  errors = 0;
  found: string[] = [];
  /** Predmety, ktoré sú práve v bublinách. Iba tie sa dajú nájsť. */
  shown: string[];
  private queue: string[];
  private elapsed = 0;
  private last = 0;
  private lockUntil = 0;
  private limit: number;
  magnifierUsed = false;
  shieldUsed = false;
  extraTimeUsed = false;

  constructor(private o: LevelOptions) {
    this.total = o.items.length;
    this.shown = o.items.slice(0, o.bubbles);
    this.queue = o.items.slice(o.bubbles);
    this.limit = o.timeLimit * 1000;
  }

  start(now: number) { if (this.state === 'ready') { this.state = 'running'; this.last = now; } }
  pause(now: number) { if (this.state === 'running') { this.update(now); if (this.state === 'running') this.state = 'paused'; } }
  resume(now: number) { if (this.state === 'paused') { this.state = 'running'; this.last = now; } }

  /** Posunie čas. Keď čas vyprší, level je prehratý. */
  update(now: number): LevelState {
    if (this.state !== 'running') return this.state;
    this.advance(now);
    this.checkTime();
    return this.state;
  }

  private advance(now: number) { this.elapsed += Math.max(0, now - this.last); this.last = now; }
  private checkTime() { if (this.state === 'running' && this.elapsed >= this.limit) { this.elapsed = this.limit; this.state = 'lost'; } }

  /** Zostávajúci čas v celých sekundách (zaokrúhlené nahor, ako na časomiere). */
  get timeLeft(): number { return Math.max(0, Math.ceil((this.limit - this.elapsed) / 1000)); }
  get lockLeft(): number { return Math.max(0, Math.ceil((this.lockUntil - this.elapsed) / 1000)); }
  get locked(): boolean { return this.elapsed < this.lockUntil; }
  get canExtraTime(): boolean { return !!this.o.extraTime && !this.extraTimeUsed && this.state === 'running' && this.timeLeft <= EXTRA_TIME_AT; }
  get canMagnifier(): boolean { return !!this.o.magnifier && !this.magnifierUsed && this.state === 'running' && this.shown.length > 0; }

  /** Ťuknutie: id predmetu pod prstom (alebo null mimo predmetov). */
  tap(id: string | null, now: number): TapResult {
    if (this.state === 'ready') this.start(now);
    if (this.state !== 'running') return { kind: 'ignored' };
    // Ťuk v tej istej chvíli, ako vyprší čas, ešte platí (docs/02, hraničné prípady).
    this.advance(now);
    const r = this.handleTap(id);
    this.checkTime();
    return r;
  }

  private handleTap(id: string | null): TapResult {
    if (this.locked) return { kind: 'locked' };
    if (id && this.shown.includes(id)) {
      this.found.push(id);
      const i = this.shown.indexOf(id);
      const next = this.queue.shift() ?? null;
      if (next) this.shown[i] = next; else this.shown.splice(i, 1);
      const won = this.found.length === this.total;
      if (won) this.state = 'won';
      return { kind: 'hit', id, won, replacedBy: next };
    }
    if (id && this.found.includes(id)) return { kind: 'ignored' };
    if (this.o.shield && !this.shieldUsed && this.errors === 0) { this.shieldUsed = true; return { kind: 'shield' }; }
    this.errors++;
    const locked = this.errors % LOCK_EVERY === 0;
    if (locked) this.lockUntil = this.elapsed + LOCK_SECONDS * 1000;
    return { kind: 'miss', errors: this.errors, locked };
  }

  /** Lupa: vráti náhodný hľadaný predmet z bublín, ktorý treba ukázať. */
  useMagnifier(rng: Rng = Math.random): string | null {
    if (!this.canMagnifier) return null;
    this.magnifierUsed = true;
    return this.shown[Math.floor(rng() * this.shown.length)];
  }

  useExtraTime(now: number): boolean {
    this.update(now);
    if (!this.canExtraTime) return false;
    this.extraTimeUsed = true;
    this.limit += EXTRA_TIME_SECONDS * 1000;
    return true;
  }

  result(): LevelResult {
    const won = this.state === 'won';
    return { won, stars: starsFor(won, this.timeLeft, this.errors, this.o.special), timeLeft: this.timeLeft, errors: this.errors,
      found: this.found.length, total: this.total, magnifierUsed: this.magnifierUsed, shieldUsed: this.shieldUsed, extraTimeUsed: this.extraTimeUsed };
  }
}
