import { MAX_SAVE_SIZE, PROFILE_KEY, BACKUP_PROFILE_KEY, LEGACY_PROFILE_KEY, SETTINGS_KEY, LEGACY_SETTINGS_KEY, migrate, normalizeSettings, type MigrationCatalog, type Profile, type Settings } from './profile';

export interface Transfer { profile: Profile; settings?: Settings }

/** Export neodosiela nič na server. Používateľ dostane bežný lokálny JSON súbor. */
export function downloadProfile(profile: Profile, settings: Settings) {
  downloadJson({format:'ultraseek-profile', version:1, profile, settings}, 'UltraSeek-profil', false);
}
export function downloadJson(data: unknown, name: string, pretty = true) {
  const blob = new Blob([JSON.stringify(data, null, pretty ? 2 : undefined)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `${name}-${new Date().toISOString().slice(0,10)}.json`;
  document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url), 1000);
}
export function parseImport(text: string, cat: MigrationCatalog): Transfer | null {
  if (!text || new TextEncoder().encode(text).byteLength > MAX_SAVE_SIZE) return null;
  try {
    const raw = JSON.parse(text);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if ('format' in raw) {
      if (raw.format === 'ultraseek-recovery' && raw.version === 1 && raw.records && typeof raw.records === 'object') {
        const safelyParse = (key:string):unknown => { try { const x=raw.records[key];return typeof x==='string' && x.length<=MAX_SAVE_SIZE ? JSON.parse(x) : null; }catch{return null;} };
        for(const key of [PROFILE_KEY,BACKUP_PROFILE_KEY,LEGACY_PROFILE_KEY]) {
          const profile=migrate(safelyParse(key),cat); if(!profile)continue;
          const modern=safelyParse(SETTINGS_KEY),legacy=safelyParse(LEGACY_SETTINGS_KEY);
          return {profile, ...(modern ? {settings:normalizeSettings(modern)} : legacy ? {settings:normalizeSettings(legacy,true)} : {})};
        }
        return null;
      }
      if (raw.format !== 'ultraseek-profile' || raw.version !== 1) return null;
      const p = migrate(raw.profile, cat); if (!p) return null;
      return {profile:p, ...(raw.settings !== undefined ? {settings:normalizeSettings(raw.settings)} : {})};
    }
    const p = migrate(raw, cat); return p ? {profile:p} : null;
  } catch { return null; }
}
export async function readImport(file: File, cat: MigrationCatalog): Promise<Transfer | null> {
  if (file.size > MAX_SAVE_SIZE) return null;
  try { return parseImport(await file.text(), cat); } catch { return null; }
}
