import { describe, expect, it, vi } from 'vitest';
import { MusicLoop } from '../src/music-loop';

const tick = async () => { await Promise.resolve(); await Promise.resolve(); };
const buffer = (name: string) => ({ name } as unknown as AudioBuffer);
class Source {
  buffer: AudioBuffer | null = null;
  loop = false; onended: (() => void) | null = null;
  connect = vi.fn((node: unknown) => node);
  start = vi.fn(); stop = vi.fn(); disconnect = vi.fn();
}
class Gain {
  gain = { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() };
  connect = vi.fn((node: unknown) => node); disconnect = vi.fn();
}
function fixture() {
  const sources: Source[] = [], gains: Gain[] = [];
  const audio = { currentTime: 10, createBufferSource: () => { const s = new Source(); sources.push(s); return s; }, createGain: () => { const g = new Gain(); gains.push(g); return g; } };
  const master = new Gain();
  const jobs: { url: string; signal: AbortSignal; resolve: (b: AudioBuffer) => void; reject: (e: Error) => void }[] = [];
  const load = vi.fn((url: string, signal: AbortSignal) => new Promise<AudioBuffer>((resolve, reject) => jobs.push({url,signal,resolve,reject})));
  const loop = new MusicLoop(audio as unknown as AudioContext, master as unknown as GainNode, load);
  const finish = async (i: number) => { jobs[i].resolve(buffer(jobs[i].url)); await tick(); };
  return { loop, sources, gains, jobs, load, finish };
}

describe('bounded music PCM ownership', () => {
  it('deduplicates repeated choices and preserves the native loop and fade', async () => {
    const f = fixture();
    f.loop.choose('vianoce'); f.loop.choose('vianoce');
    expect(f.load).toHaveBeenCalledTimes(1); await f.finish(0);
    f.loop.choose('vianoce');
    expect(f.load).toHaveBeenCalledTimes(1);
    expect(f.sources[0].loop).toBe(true);
    expect(f.sources[0].start).toHaveBeenCalledOnce();
    expect(f.gains[0].gain.linearRampToValueAtTime).toHaveBeenCalledWith(1,10.8);
  });
  it('keeps current music until replacement is ready; releases the fading source and gain', async () => {
    const f=fixture();f.loop.choose('a');await f.finish(0);f.loop.choose('b');
    expect(f.sources[0].stop).not.toHaveBeenCalled();
    await f.finish(1);expect(f.sources[0].stop).toHaveBeenCalledWith(11.5);
    expect(f.gains[0].gain.setTargetAtTime).toHaveBeenCalledWith(0,10,0.25);
    f.sources[0].onended?.();
    expect(f.sources[0].disconnect).toHaveBeenCalledOnce();expect(f.gains[0].disconnect).toHaveBeenCalledOnce();
    expect(f.sources[0].onended).toBeNull();expect(f.sources[1].stop).not.toHaveBeenCalled();
    f.loop.choose('a');expect(f.load).toHaveBeenCalledTimes(3); // no decoded cache
  });
  it('during fast switches releases the previous crossfade before decoding a third track', async () => {
    const f=fixture();f.loop.choose('a');await f.finish(0);f.loop.choose('b');await f.finish(1);
    f.loop.choose('c');expect(f.sources[0].disconnect).toHaveBeenCalledOnce();
    expect(f.sources[1].stop).not.toHaveBeenCalled();await f.finish(2);
    expect(f.sources[1].stop).toHaveBeenCalledWith(11.5);
    expect(f.sources.filter(s=>!s.disconnect.mock.calls.length)).toHaveLength(2);
    f.sources[1].onended?.(); expect(f.sources.filter(s=>!s.disconnect.mock.calls.length)).toHaveLength(1);
  });
  it('serialises overlapping fetch/decode and only starts the latest selection', async () => {
    const f=fixture();f.loop.choose('a');f.loop.choose('b');f.loop.choose('c');
    expect(f.jobs).toHaveLength(1);expect(f.jobs[0].signal.aborted).toBe(true);
    await f.finish(0); // stale decode completes even after abort
    expect(f.sources).toHaveLength(0);expect(f.jobs.map(j=>j.url)).toEqual(['a','c']);
    await f.finish(1);expect(f.sources).toHaveLength(1);expect(f.sources[0].buffer).toEqual(buffer('c'));
  });
  it('returning to a playing track cancels pending music without restarting current audio', async () => {
    const f=fixture();f.loop.choose('a');await f.finish(0);f.loop.choose('b');f.loop.choose('a');
    expect(f.jobs[1].signal.aborted).toBe(true);await f.finish(1);
    expect(f.sources).toHaveLength(1);expect(f.jobs).toHaveLength(2);
    expect(f.sources[0].stop).not.toHaveBeenCalled();
  });
  it('returning to a cancelled pending track retries the latest request', async () => {
    const f=fixture();f.loop.choose('a');f.loop.choose('b');f.loop.choose('a');
    await f.finish(0);expect(f.jobs.map(j=>j.url)).toEqual(['a','a']);
    await f.finish(1);expect(f.sources).toHaveLength(1);
  });
  it('retries a transient failure only on a subsequent choose, retaining previous music', async () => {
    const f=fixture();f.loop.choose('a');await f.finish(0);f.loop.choose('b');
    f.jobs[1].reject(new Error('offline'));await tick();
    expect(f.sources[0].stop).not.toHaveBeenCalled();expect(f.jobs).toHaveLength(2);
    f.loop.choose('b');expect(f.jobs).toHaveLength(3);await f.finish(2);expect(f.sources).toHaveLength(2);
  });
});
