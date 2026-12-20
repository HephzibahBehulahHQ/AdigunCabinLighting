import { describe, expect, it } from 'vitest';
import { cabinAudioAssetKey } from './audio-asset-store';

describe('browser-local cabin audio asset keys', () => {
  it('isolates each project, mood scene, and announcement role', () => {
    expect(cabinAudioAssetKey('project-a', 'mood', 'boarding')).not.toBe(cabinAudioAssetKey('project-a', 'mood', 'sleep'));
    expect(cabinAudioAssetKey('project-a', 'mood', 'boarding')).not.toBe(cabinAudioAssetKey('project-b', 'mood', 'boarding'));
    expect(cabinAudioAssetKey('project-a', 'welcome')).not.toBe(cabinAudioAssetKey('project-a', 'tour'));
    expect(cabinAudioAssetKey('project-a', 'welcome', 'ignored')).toBe(cabinAudioAssetKey('project-a', 'welcome'));
  });
});

it('rejects every operation captured by an invalidated owner before IndexedDB access',async()=>{
 const {createWorkspaceScope}=await import('./workspace-storage');
 const {readCabinAudioAsset,saveCabinAudioAsset,deleteCabinAudioAsset}=await import('./audio-asset-store');
 const scope=createWorkspaceScope('verified-A');scope.active=false;
 await expect(readCabinAudioAsset('key',scope)).rejects.toThrow('Account workspace changed');
 await expect(deleteCabinAudioAsset('key',scope)).rejects.toThrow('Account workspace changed');
 await expect(saveCabinAudioAsset({key:'key',projectId:'A',role:'mood',sceneId:'scene',title:'A',fileName:'audio.wav',mediaType:'audio/wav',rightsReference:'own recording',savedAt:'2026-12-20',blob:new Blob()},scope)).rejects.toThrow('Account workspace changed');
});
