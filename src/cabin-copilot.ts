import { SAFETY_ZONE_IDS, type RGBW, type ZoneState, type ControlZoneId, type ZoneId } from './scene-engine';
export type CabinDraft={zoneId:ControlZoneId;before:RGBW;after:RGBW};
export function draftCabinZone(text:string,zones:readonly ZoneState[]):CabinDraft|null{
 const match=/^(?:draft|set)\s+([a-z0-9:_-]+)\s+(?:rgbw\s+)?(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)$/i.exec(text.trim());
 if(!match)return null;
 const zone=zones.find(z=>z.id===match[1]);if(!zone)throw Error('Choose a zone that exists in this cabin.');
 if(SAFETY_ZONE_IDS.includes(zone.id as ZoneId)||zone.parentZoneId&&SAFETY_ZONE_IDS.includes(zone.parentZoneId))throw Error('Emergency and exit lighting cannot be changed by this copilot.');
 const values=match.slice(2).map(Number);if(values.some(n=>!Number.isFinite(n)||n<0||n>100))throw Error('RGBW values must each be between 0 and 100.');
 return {zoneId:zone.id,before:{...zone.rgbw},after:{r:values[0],g:values[1],b:values[2],w:values[3]}};
}
export function validateCabinDraft(draft:CabinDraft,zones:readonly ZoneState[]):void{
 const zone=zones.find(z=>z.id===draft.zoneId);if(!zone||JSON.stringify(zone.rgbw)!==JSON.stringify(draft.before))throw Error('The zone changed. Create a fresh draft before applying.');
 const checked=draftCabinZone('draft '+draft.zoneId+' '+[draft.after.r,draft.after.g,draft.after.b,draft.after.w].join(' '),zones);if(!checked)throw Error('Invalid draft.');
}
