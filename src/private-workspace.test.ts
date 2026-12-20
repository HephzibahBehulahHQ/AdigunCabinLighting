import {describe,it,expect,vi,afterEach} from 'vitest';
import {privateWorkspace,setPrivateWorkspaceEnabled,privateWorkspaceEnabled,subscribePrivateWorkspace} from './private-workspace';
import {createWorkspaceScope} from './workspace-storage';
afterEach(()=>{setPrivateWorkspaceEnabled(false);vi.unstubAllGlobals();});
describe('server-controlled private capability',()=>{
 it('starts closed and never sends private requests until explicitly enabled',async()=>{const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);await expect(privateWorkspace(createWorkspaceScope('A',undefined,'fixture-login'),{operation:'profile-read'})).rejects.toThrow('Private workspace unavailable');expect(fetcher).not.toHaveBeenCalled();});
 it('notifies subscribers and resets closed on server disable acknowledgement',async()=>{const changed=vi.fn(),stop=subscribePrivateWorkspace(changed);setPrivateWorkspaceEnabled(true);expect(privateWorkspaceEnabled()).toBe(true);vi.stubGlobal('fetch',vi.fn(async()=>({ok:false,json:async()=>({error:'private-workspace-not-enabled'})})));await expect(privateWorkspace(createWorkspaceScope('A',undefined,'fixture-login'),{operation:'profile-read'})).rejects.toThrow();expect(privateWorkspaceEnabled()).toBe(false);expect(changed).toHaveBeenCalledTimes(2);stop();});
 it('enabling does not authorize guests or inactive owners',async()=>{setPrivateWorkspaceEnabled(true);const fetcher=vi.fn();vi.stubGlobal('fetch',fetcher);await expect(privateWorkspace(createWorkspaceScope(null),{operation:'project-list'})).rejects.toThrow('Verified account required');const stale=createWorkspaceScope('A');stale.active=false;await expect(privateWorkspace(stale,{operation:'project-list'})).rejects.toThrow('Verified account required');expect(fetcher).not.toHaveBeenCalled();});
});
