import {useEffect,useRef,useState} from 'react';
import type {AppLocale} from './studio-localization';
import type {WorkspaceScope} from './workspace-storage';
import {cabinProject,type CabinProjectState} from './native-project';
import {privateProjects,type CloudProject} from './private-workspace';
const copy={
 en:['Save project','Project name','Choose a destination','Save in this browser','Save on this device…','Download a file','Save to my account','Save','Cancel','Audio files remain in this browser. Download location follows your browser settings.','Download started; confirm the file exists before leaving.','Saved in this browser','File saved','Saved to your account'],
 de:['Projekt speichern','Projektname','Speicherziel wählen','In diesem Browser speichern','Auf diesem Gerät speichern…','Datei herunterladen','In meinem Konto speichern','Speichern','Abbrechen','Audiodateien bleiben in diesem Browser. Der Downloadort folgt deinen Browsereinstellungen.','Download gestartet; prüfe die Datei vor dem Verlassen.','In diesem Browser gespeichert','Datei gespeichert','Im Konto gespeichert'],
 yo:['Fi iṣẹ́ pamọ́','Orúkọ iṣẹ́','Yan ibi ìpamọ́','Fi pamọ́ nínú aṣàwákiri yìí','Fi pamọ́ sórí ẹ̀rọ yìí…','Ṣe àgbékalẹ̀ fáìlì','Fi pamọ́ sí àkọọ́lẹ̀ mi','Fi pamọ́','Fagilé','Ohùn dúró nínú aṣàwákiri yìí. Ètò aṣàwákiri ló yan ibi àgbékalẹ̀.','Àgbékalẹ̀ ti bẹ̀rẹ̀; ṣàyẹ̀wò fáìlì kí o tó jáde.','A fi pamọ́ nínú aṣàwákiri yìí','A fi fáìlì pamọ́','A fi pamọ́ sí àkọọ́lẹ̀ rẹ'],
 pcm:['Save project','Project name','Choose where to save','Save inside dis browser','Save for dis device…','Download a file','Save for my account','Save','Cancel','Audio files go remain for dis browser. Your browser settings control download location.','Download don start; check say di file dey before you leave.','Saved inside dis browser','File don save','Saved for your account'],
} satisfies Record<AppLocale,string[]>;
type FileWindow=Window & {showSaveFilePicker?: (options:unknown)=>Promise<{createWritable:()=>Promise<{write:(text:string)=>Promise<void>;close:()=>Promise<void>}>}>};
export function ProjectSaveDialog({locale,privateEnabled=false,scope,projectId,state,row,saveBrowser,saved,close}:{locale:AppLocale;privateEnabled?:boolean;scope:WorkspaceScope;projectId:string;state:CabinProjectState;row:CloudProject|null;saveBrowser:(name:string,state:CabinProjectState)=>void;saved:(name:string,status:string,row:CloudProject|null)=>void;close:()=>void}){
 const t=copy[locale],nameRef=useRef<HTMLInputElement>(null),[name,setName]=useState(state.projectName??''),[destination,setDestination]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const supportsPicker=typeof(window as FileWindow).showSaveFilePicker==='function';
 useEffect(()=>{nameRef.current?.focus();const esc=(event:KeyboardEvent)=>{if(event.key==='Escape'&&!busy)close();};window.addEventListener('keydown',esc);return()=>window.removeEventListener('keydown',esc);},[busy,close]);
 async function save(){
  if(busy||!name.trim()||name.trim().length>120||!destination||!scope.active)return;
  const document=cabinProject(projectId,{...state,projectName:name.trim()});const fileName=name.trim().replace(/[<>:"/\\|?*]/g,'-')+'.adigun-cabin.json';
  // The actual OS picker starts synchronously inside this user action.
  const picker=destination==='file'&&supportsPicker?(window as FileWindow).showSaveFilePicker!({suggestedName:fileName,types:[{description:'CabinLighting project',accept:{'application/json':['.json']}}]}):null;
  setBusy(true);setError('');
  try{
   if(destination==='browser'){saveBrowser(name.trim(),document.state);saved(name.trim(),t[11],null);}
   else if(destination==='cloud'){const result=await privateProjects(scope).save(document,row??undefined);if(!scope.active)return;saved(name.trim(),t[13],result);}
   else if(picker){const handle=await picker;if(!scope.active)return;
    if(scope.owner){const response=await fetch('/api/account',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({step:'session'})});const verified=await response.json();if(!response.ok||verified.step!=='signed-in'||verified.user?.id!==scope.owner||verified.loginNonce!==scope.loginNonce||!scope.active)throw Error('Account workspace changed');}
    const writable=await handle.createWritable();if(!scope.active)throw Error('Account workspace changed');await writable.write(JSON.stringify(document,null,2));await writable.close();if(!scope.active)return;saved(name.trim(),t[12],null);
   }else{const url=URL.createObjectURL(new Blob([JSON.stringify(document,null,2)],{type:'application/json'}));const a=window.document.createElement('a');a.href=url;a.download=fileName;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);saved(name.trim(),t[10],null);}
   close();
  }catch(reason){if(scope.active&&!(reason instanceof DOMException&&reason.name==='AbortError'))setError(reason instanceof Error?reason.message:'Save failed');}
  finally{setBusy(false);}
 }
 return <div className="cabin-account-backdrop"><section role="dialog" aria-modal="true" aria-labelledby="project-save-heading" className="cabin-account"><h2 id="project-save-heading">{t[0]}</h2><form onSubmit={event=>{event.preventDefault();void save();}}><label>{t[1]}<input ref={nameRef} required maxLength={120} value={name} onChange={event=>setName(event.target.value)} disabled={busy}/></label><label>{t[2]}<select aria-label={t[2]} required value={destination} onChange={event=>setDestination(event.target.value)} disabled={busy}><option value="">{t[2]}</option><option value="browser">{t[3]}</option><option value="file">{supportsPicker?t[4]:t[5]}</option>{privateEnabled&&scope.owner&&<option value="cloud">{t[6]}</option>}</select></label><p>{t[9]}</p>{error&&<p role="alert">{error}</p>}<div className="cabin-account-actions"><button className="button button-primary" disabled={busy||!name.trim()||!destination}>{t[7]}</button><button type="button" className="button button-outline" disabled={busy} onClick={close}>{t[8]}</button></div></form></section></div>;
}
