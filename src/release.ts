/** All relative gameplay assets belong to one release; no pointer changes mid-round. */
export const releaseId = typeof document === 'undefined' ? '' :
  document.querySelector<HTMLMetaElement>('meta[name="ultraseek-release"]')?.content ?? '';
export const validRelease = (id: string) => /^[0-9a-f]{64}$/.test(id);
export function releaseRoot(): URL { return new URL('./', location.href); }
export function resource(path: string): string {
  if (!validRelease(releaseId) || !path || /^(https?:|data:|blob:)/.test(path)) return path;
  return new URL('releases/' + releaseId + '/' + path.replace(/^\.\//,''), releaseRoot()).href;
}
