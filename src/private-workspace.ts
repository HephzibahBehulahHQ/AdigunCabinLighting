import type {WorkspaceScope} from './workspace-storage';
import {validateCabinProject,type CabinProjectFile} from './native-project';
export type CloudProject={id:string;native_id:string;title:string;revision:number;updated_at:string;document?:CabinProjectFile};
export type PrivateProfile={displayName:string;avatar:string};
// Production remains closed until explicit hosted acceptance; no browser preference can enable it.
let enabled=false;
const capabilityListeners=new Set<()=>void>();
export const privateWorkspaceEnabled=()=>enabled;
export const subscribePrivateWorkspace=(listener:()=>void)=>{capabilityListeners.add(listener);return()=>{capabilityListeners.delete(listener);};};
export function setPrivateWorkspaceEnabled(value:boolean){if(enabled===value)return;enabled=value;for(const listener of capabilityListeners)listener();}
export async function privateWorkspace(scope:WorkspaceScope,payload:Record<string,unknown>,signal?:AbortSignal):Promise<unknown>{
 if(!enabled)throw Error('Private workspace unavailable');
 if(!scope.active||!scope.owner||!scope.loginNonce)throw Error('Verified account required');
 const response=await fetch('/api/account',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({step:'workspace',expectedUserId:scope.owner,expectedLoginNonce:scope.loginNonce,payload}),signal});
 const result=await response.json();
 if(result.error==='private-workspace-not-enabled')setPrivateWorkspaceEnabled(false);
 if(!scope.active)throw Error('Account workspace changed');
 if(!response.ok||result.step!=='workspace')throw Error(result.error==='project-changed'?'Project changed. Reload before saving.':'Private workspace unavailable');
 return result.data;
}
export function privateProjects(scope:WorkspaceScope){return{
 async list(){return await privateWorkspace(scope,{operation:'project-list'}) as CloudProject[];},
 async read(id:string){const value=await privateWorkspace(scope,{operation:'project-read',id}) as CloudProject|null;if(!value?.document)throw Error('Project unavailable');return {...value,document:validateCabinProject(value.document)};},
 async save(document:CabinProjectFile,row?:CloudProject){validateCabinProject(document);return await privateWorkspace(scope,{operation:'project-save',document,id:row?.id,revision:row?.revision}) as CloudProject;},
 async delete(row:CloudProject){await privateWorkspace(scope,{operation:'project-delete',id:row.id,revision:row.revision});},
};}
