import { t, setLang } from '../i18n';
import { LANGS, saveProfile, saveSettings, wipe, type KV, type MigrationCatalog, type ProfileState, type Lang } from './profile';
import { downloadJson, readImport } from './transfer';

/** Poškodený stav zostáva na disku, až kým hráč výslovne nepotvrdí obnovu alebo zmazanie. */
export function showRecovery(store: KV, state: Extract<ProfileState,{kind:'recovery'}>, cat: MigrationCatalog, isCurrent: () => boolean) {
  const preferred = state.candidate?.uiLang ?? navigator.language.slice(0,2);
  setLang((LANGS as readonly string[]).includes(preferred) ? preferred as Lang : 'en');
  const fit = document.getElementById('fit'); if (fit) { fit.inert = true; fit.setAttribute('aria-hidden','true'); }
  const modal = document.createElement('section'); modal.id='profileRecovery'; modal.className='session-notice';
  modal.setAttribute('role','alertdialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-labelledby','recoveryTitle');
  const card = document.createElement('div'); card.className='session-card recovery-card';
  const title=document.createElement('h1');title.id='recoveryTitle';title.textContent=t('recoveryTitle');
  const text=document.createElement('p');text.textContent=t('recoveryText');
  const status=document.createElement('p');status.id='recoveryStatus';status.setAttribute('role','status');status.hidden=true;
  const error=(message:string)=>{status.hidden=false;status.textContent=message};
  const button=(key:string,name:string, fn:()=>void)=>{const b=document.createElement('button');b.type='button';b.id=name;b.className='btn pill';b.textContent=t(key);b.onclick=fn;card.append(b);return b;};
  card.append(title,text,status);
  if(state.candidate) button('restoreBackup','recoverBackup',()=>{
    if (!isCurrent() || !confirm(t('restoreConfirm'))) return;
    const result=saveProfile(store,state.candidate!);if(!result.saved){error(t('saveFailed'));return;}
    if(!result.backup)alert(t('backupSaveFailed'));
    location.reload();
  });
  button('exportDamaged','recoverExport',()=>downloadJson({format:'ultraseek-recovery',version:1,records:state.raw},'UltraSeek-zachrana'));
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;input.id='recoveryFile';card.append(input);
  button('importProgress','recoverImport',()=>input.click());
  input.onchange=async()=>{
    const file=input.files?.[0];input.value='';if(!file)return;
    const data=await readImport(file,cat);if(!data){error(t('importInvalid'));return;}
    if(!isCurrent() || !confirm(t('importConfirm')))return;
    const result=saveProfile(store,data.profile);if(!result.saved){error(t('saveFailed'));return;}
    if(data.settings && !saveSettings(store,data.settings)) alert(t('settingsSaveFailed'));
    else if(!result.backup) alert(t('backupSaveFailed'));
    location.reload();
  };
  button('recoveryNew','recoverNew',()=>{
    if(!isCurrent() || !confirm(t('recoveryNewConfirm')))return;
    try{wipe(store);location.reload();}catch{error(t('saveFailed'));}
  });
  button('retry','recoverRetry',()=>location.reload());
  modal.append(card);document.body.append(modal);card.querySelector('button')?.focus();
}
