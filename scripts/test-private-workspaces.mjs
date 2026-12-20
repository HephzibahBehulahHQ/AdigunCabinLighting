// Isolated actual PostgreSQL/PGlite role proof; no network, hosted users, or credentials.
// PGLITE_MODULE may point to a locally installed @electric-sql/pglite module.
import process from 'node:process';
import console from 'node:console';
import {URL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
const {PGlite}=await import(process.env.PGLITE_MODULE || '@electric-sql/pglite');
const root=new URL('../',import.meta.url),db=new PGlite();
try{
 const fixture=await readFile(new URL('tests/private-workspaces.sql',root),'utf8');
 let sql=fixture.replace('create extension pgcrypto schema extensions;','');
 for(const path of ['supabase/migrations/202611220001_adiguncabinlighting_product_accounts.sql','supabase/migrations/DRAFT_20261220_private_workspaces.sql']){
  let content=await readFile(new URL(path,root),'utf8');
  if(path.includes('20261122'))content=content.slice(0,content.indexOf('create table adiguncabinlighting_private.account_worker_key'));
  sql=sql.replace('\\i /work/'+path,()=>content);
 }
 await db.exec(sql);
 console.log('PASS actual PostgreSQL policies: two owners, profile privacy, anonymous/unverified denial, revision conflicts.');
 console.log('Source:',fileURLToPath(root));
}finally{await db.close();}
