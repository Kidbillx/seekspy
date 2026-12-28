import { getLang, setLang, t } from '../i18n';
import { LANGS, PROFILE_KEY, type Lang } from './profile';

type Notice = 'Busy' | 'Unavailable' | 'Conflict' | 'Storage';
const language = (): Lang => {
  const valid = (x: unknown): x is Lang => typeof x === 'string' && (LANGS as readonly string[]).includes(x);
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null');
    if (valid(p?.uiLang)) return p.uiLang;
    const web = localStorage.getItem('ultraseek-web-lang'); if (valid(web)) return web;
  } catch { /* žiadny zápis, ani poškodený profil nebráni hláške */ }
  const lang = (navigator.language ?? 'sk').slice(0, 2);
  return valid(lang) ? lang : 'en';
};

/** Blokovaná karta neobsahuje aktívny herný formulár. Dostupná aj klávesnicou a čítačkou. */
export function showSessionNotice(type: Notice, hasApp = false) {
  if (document.getElementById('sessionNotice')) return;
  setLang(hasApp ? getLang() : language());
  const fit = document.getElementById('fit');
  if (fit) { fit.inert = true; fit.setAttribute('aria-hidden', 'true'); }
  const modal = document.createElement('section'); modal.id = 'sessionNotice'; modal.className = 'session-notice';
  modal.setAttribute('role', 'alertdialog'); modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'sessionTitle'); modal.setAttribute('aria-describedby', 'sessionText');
  const card = document.createElement('div'); card.className = 'session-card';
  const title = document.createElement('h1'); title.id = 'sessionTitle'; title.textContent = t('session' + type + 'Title');
  const text = document.createElement('p'); text.id = 'sessionText'; text.textContent = t('session' + type + 'Text');
  const retry = document.createElement('button'); retry.id = 'sessionRetry'; retry.type = 'button'; retry.className = 'btn pill'; retry.textContent = t('retry');
  retry.onclick = () => location.reload();
  card.append(title, text, retry); modal.append(card); document.body.append(modal); retry.focus();
}
