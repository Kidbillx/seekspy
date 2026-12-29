/** Gapless Web Audio loop with bounded ownership of decoded PCM.
 * Keep one playing source and at most one retiring source OR one decode.
 * Compressed MP3 bytes are still cached by the browser/offline worker.
 */
type Track = { url: string; src: AudioBufferSourceNode; gain: GainNode };
type Pending = { url: string; controller: AbortController };
type Load = (url: string, signal: AbortSignal) => Promise<AudioBuffer>;

export class MusicLoop {
  private wanted = '';
  private current: Track | null = null;
  private retiring: Track | null = null;
  private pending: Pending | null = null;

  constructor(private audio: AudioContext, private master: GainNode, private load: Load) {}

  choose(url: string) {
    this.wanted = url;
    if (this.pending && this.pending.url !== url) this.pending.controller.abort();
    this.pump();
  }

  private pump() {
    if (!this.wanted || this.current?.url === this.wanted || this.pending) return;
    // Very quick switching: release the older crossfade before another decode.
    // The currently playing track remains audible until its replacement is ready.
    this.releaseRetiring();
    const pending = { url: this.wanted, controller: new AbortController() };
    this.pending = pending;
    void this.run(pending);
  }

  private async run(pending: Pending) {
    const { url, controller } = pending;
    try {
      const buffer = await this.load(url, controller.signal);
      // decodeAudioData cannot be cancelled mid-decode; discard a stale result.
      if (controller.signal.aborted || this.wanted !== url) return;
      this.switchTo(url, buffer);
    } catch { /* transient failure: retain current music; a later choose retries */ }
    finally {
      this.pending = null;
      // Serialise downloads/decodes; never accumulate an unbounded queue.
      if (this.wanted !== url || controller.signal.aborted) this.pump();
    }
  }

  private release(track: Track, stop = true) {
    track.src.onended = null;
    if (stop) try { track.src.stop(); } catch { /* already stopped */ }
    track.src.disconnect();
    track.gain.disconnect();
  }

  private releaseRetiring() {
    const old = this.retiring;
    this.retiring = null;
    if (old) this.release(old);
  }

  private switchTo(url: string, buffer: AudioBuffer) {
    const src = this.audio.createBufferSource(), gain = this.audio.createGain();
    const next = { url, src, gain }, now = this.audio.currentTime;
    try {
      src.buffer = buffer;
      src.loop = true; // maintain the gapless loop of the existing Web Audio player
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(1, now + 0.8);
      src.connect(gain).connect(this.master);
      src.start();
    } catch (error) {
      this.release(next);
      throw error;
    }
    const old = this.current;
    this.current = next;
    if (!old) return;
    this.retiring = old;
    old.src.onended = () => {
      if (this.retiring === old) {
        this.retiring = null;
        this.release(old, false);
      }
    };
    try {
      old.gain.gain.cancelScheduledValues(now);
      old.gain.gain.setTargetAtTime(0, now, 0.25);
      old.src.stop(now + 1.5);
    } catch { this.releaseRetiring(); }
  }
}
