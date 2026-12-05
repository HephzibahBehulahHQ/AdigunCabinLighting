import {useState} from 'react';
import {draftCabinZone,validateCabinDraft,type CabinDraft} from './cabin-copilot';
import type {ControlZoneId,ZoneState} from './scene-engine';
import type {AppLocale} from './studio-localization';
import './cabin-copilot.css';
const copy={
 en:{title:'Adigun BOT · Simulation',open:'Open Adigun BOT',close:'Close',send:'Ask',apply:'Apply reviewed draft',prompt:'Try: list zones, select zone windows, draft windows 20 30 40 10',intro:'Inspect this cabin and prepare RGBW changes. Drafts require your review; this assistant never controls aircraft or bench hardware.'},
 de:{title:'Adigun BOT · Simulation',open:'Adigun BOT öffnen',close:'Schließen',send:'Fragen',apply:'Geprüften Entwurf anwenden',prompt:'Beispiel: list zones, select zone windows, draft windows 20 30 40 10',intro:'Kabinenzonen prüfen und RGBW-Änderungen vorbereiten. Entwürfe müssen bestätigt werden. Keine Steuerung von Flugzeug- oder Laborhardware.'},
 yo:{title:'Adigun BOT · Simulation',open:'Ṣí Adigun BOT',close:'Pa',send:'Beere',apply:'Lo àtúnṣe tí o ṣàyẹ̀wò',prompt:'Àpẹẹrẹ: list zones, select zone windows, draft windows 20 30 40 10',intro:'Ṣàyẹ̀wò àwọn apá kabini, kí o sì pèsè àtúnṣe RGBW. O gbọdọ̀ fọwọ́ sí àtúnṣe; kò ṣàkóso ohun èlò ọkọ̀ òfurufú tàbí yàrá.'},
 pcm:{title:'Adigun BOT · Simulation',open:'Open Adigun BOT',close:'Close',send:'Ask',apply:'Apply draft wey you review',prompt:'Try: list zones, select zone windows, draft windows 20 30 40 10',intro:'Check cabin zones and prepare RGBW changes. You must review draft before apply. This bot no dey control aircraft or bench hardware.'}
};
export function CabinCopilot({zones,sceneName,locale,onSelect,onApply,blocked,context}:{zones:ZoneState[];sceneName:string;locale:AppLocale;onSelect:(id:ControlZoneId)=>void;onApply:(draft:CabinDraft)=>void;blocked:boolean;context:string}){
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[answer,setAnswer]=useState(''),[draft,setDraft]=useState<CabinDraft|null>(null),[draftContext,setDraftContext]=useState('');const t=copy[locale];
 function ask(){setDraft(null);try{const planned=draftCabinZone(query,zones);if(planned){setDraft(planned);setDraftContext(context);const display=(v:typeof planned.after)=>`R ${v.r} · G ${v.g} · B ${v.b} · W ${v.w}`;setAnswer(display(planned.before)+' → '+display(planned.after));}
 else if(/^list zones$/i.test(query.trim()))setAnswer(zones.map(z=>z.id+' — '+z.name).join('\n'));
 else if(/^select zone /i.test(query)){const id=query.trim().slice(12),zone=zones.find(z=>z.id===id);if(!zone)throw Error('Choose an existing cabin zone.');onSelect(zone.id);setAnswer(zone.name+' · RGBW '+JSON.stringify(zone.rgbw));}
 else if(/^(?:summary|scene summary)$/i.test(query.trim()))setAnswer(sceneName+' · '+zones.length+' zones. These are stored simulation settings, not measured aircraft output.');
 else setAnswer(t.prompt);}
 catch(error){setAnswer(error instanceof Error?error.message:'Invalid request.');}}
 if(blocked)return null;
 return <aside className="cabin-copilot"><button type="button" className="cabin-copilot-launch" aria-label={t.open} aria-expanded={open} onClick={()=>setOpen(!open)}>AI</button>{open&&<section aria-label={t.title} className="cabin-copilot-panel"><header><strong>{t.title}</strong><button type="button" onClick={()=>setOpen(false)}>{t.close}</button></header><p>{t.intro}</p><form onSubmit={event=>{event.preventDefault();ask();}}><label>{t.prompt}<input aria-label="Cabin copilot request" value={query} onChange={event=>setQuery(event.target.value)} maxLength={500}/></label><button type="submit">{t.send}</button></form><output aria-live="polite">{answer}</output>{draft&&<button type="button" onClick={()=>{try{if(draftContext!==context)throw Error('The project or scene changed. Prepare a new draft.');validateCabinDraft(draft,zones);onApply(draft);setAnswer('Applied the reviewed RGBW values to '+draft.zoneId+' in the local simulation.');setDraft(null);}catch(error){setDraft(null);setAnswer(error instanceof Error?error.message:'Draft could not be applied.');}}}>{t.apply}</button>}</section>}</aside>;
}
