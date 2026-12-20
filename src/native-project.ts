import {validateSceneFile,normalizeRGBW,type ZoneState,type SceneFile,type ControlZoneId} from './scene-engine';
import {validateCabinConfig,type CabinConfig} from './cabin-config';
export type CabinProjectState={zones:ZoneState[];scenes:SceneFile[];intensity:number;activeSceneId:string;selectedZoneId:ControlZoneId;projectName?:string;cabinConfig?:CabinConfig;aircraftMeshId?:string|null};
export type CabinProjectFile={kind:'AdigunCabinLightingProject';schemaVersion:1;projectId:string;state:CabinProjectState};
export const MAX_CABIN_PROJECT_BYTES=5_000_000;
export function validateCabinProject(value:unknown):CabinProjectFile{
 const raw=value as Partial<CabinProjectFile>;
 if(!raw || raw.kind!=='AdigunCabinLightingProject'||raw.schemaVersion!==1||typeof raw.projectId!=='string'||!raw.projectId||raw.projectId.length>200)throw Error('Invalid CabinLighting project format');
 const state=raw.state;if(!state||typeof state.projectName!=='string'||!state.projectName.trim()||state.projectName.length>120||!Array.isArray(state.zones)||!Array.isArray(state.scenes)||!state.scenes.length||state.zones.length>2000||state.scenes.length>200)throw Error('Invalid CabinLighting project data');
 if(!Number.isFinite(state.intensity)||state.intensity<0||state.intensity>100||typeof state.activeSceneId!=='string'||typeof state.selectedZoneId!=='string')throw Error('Invalid CabinLighting project state');
 for(const scene of state.scenes)validateSceneFile(scene);
 if(!state.scenes.some(scene=>scene.id===state.activeSceneId))throw Error('Active scene is missing');
 for(const zone of state.zones){if(!zone||typeof zone.id!=='string'||typeof zone.name!=='string'||!zone.rgbw)throw Error('Invalid cabin zone');const normalized=normalizeRGBW(zone.rgbw);for(const channel of ['r','g','b','w'] as const)if(normalized[channel]!==zone.rgbw[channel])throw Error('Out-of-range RGBW data');}
 if(state.cabinConfig){const normalized=validateCabinConfig(state.cabinConfig);for(const key of Object.keys(normalized) as (keyof CabinConfig)[])if(normalized[key]!==state.cabinConfig[key])throw Error('Out-of-range cabin configuration');}
 const source=JSON.stringify(raw);if(new TextEncoder().encode(source).length>MAX_CABIN_PROJECT_BYTES)throw Error('CabinLighting project exceeds 5,000,000 bytes');
 return structuredClone(raw) as CabinProjectFile;
}
export function cabinProject(projectId:string,state:CabinProjectState):CabinProjectFile{return validateCabinProject({kind:'AdigunCabinLightingProject',schemaVersion:1,projectId,state});}
