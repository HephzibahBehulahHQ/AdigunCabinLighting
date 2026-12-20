import {it,expect} from 'vitest';
import {cabinProject,validateCabinProject} from './native-project';
import {makeDefaultZones,PRESETS} from './scene-engine';
import {DEFAULT_CABIN_CONFIG} from './cabin-config';
const native=()=>cabinProject('stable-id',{projectName:'G650 lighting',zones:makeDefaultZones(),scenes:structuredClone(PRESETS),activeSceneId:PRESETS[0].id,selectedZoneId:'ceiling',intensity:72,cabinConfig:DEFAULT_CABIN_CONFIG,aircraftMeshId:'g650er'});
it('roundtrips actual native zones/scenes/cabin and stable project identity without truncation',()=>{const file=native();expect(validateCabinProject(JSON.parse(JSON.stringify(file)))).toEqual(file);const renamed=cabinProject(file.projectId,{...file.state,projectName:'Renamed cabin'});expect(renamed.projectId).toBe(file.projectId);expect(renamed.state.scenes).toEqual(file.state.scenes);});
it('rejects wrong formats, absent active scenes, invalid RGBW and excessive document data',()=>{const file=native();expect(()=>validateCabinProject({...file,kind:'SceneFile'})).toThrow();expect(()=>cabinProject(file.projectId,{...file.state,activeSceneId:'absent'})).toThrow();const zones=structuredClone(file.state.zones);zones[0].rgbw.r=101;expect(()=>cabinProject(file.projectId,{...file.state,zones})).toThrow();expect(()=>validateCabinProject({...file,notes:'x'.repeat(5_000_001)})).toThrow('5,000,000');});
