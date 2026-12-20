import type {WorkspaceScope} from './workspace-storage';
import {validateCabinProject,type CabinProjectFile} from './native-project';
export type CloudProject={id:string;native_id:string;title:string;revision:number;updated_at:string;document?:CabinProjectFile};
export type PrivateProfile={displayName:string;avatar:string};
export async function privateWorkspace(scope:WorkspaceScope,payload:Record<string,unknown>,signal?:AbortSignal):Promise<unknown>{
 if(!scope.active||!scope.owner)throw Error('Verified account required');
 const response=await fetch('/api/account',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({step:'workspace',expectedUserId:scope.owner,payload}),signal});
 const result=await response.json();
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
