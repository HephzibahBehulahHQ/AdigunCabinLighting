import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {clearPendingAccountPrompt,readPendingAccountPrompt,savePendingAccountPrompt} from './pending-account-prompt';
describe('pending email-code prompt',()=>{
 let values:Map<string,string>;
 beforeEach(()=>{values=new Map();vi.stubGlobal('sessionStorage',{getItem:(key:string)=>values.get(key)??null,setItem:(key:string,value:string)=>values.set(key,value),removeItem:(key:string)=>values.delete(key)});clearPendingAccountPrompt();});
 afterEach(()=>{clearPendingAccountPrompt();vi.unstubAllGlobals();vi.useRealTimers();});
 it('persists only prompt metadata and expires without retaining account credentials or consent',()=>{
  vi.useFakeTimers();vi.setSystemTime(new Date('2026-12-20T20:00:00Z'));
  const prompt={mode:'sign-in' as const,challengeId:'prompt-id',expiresAt:Date.now()+600000};
  savePendingAccountPrompt({...prompt,email:'private@example.invalid',password:'not-to-store',consent:true} as typeof prompt);
  expect(JSON.parse([...values.values()][0])).toEqual(prompt);
  expect(readPendingAccountPrompt()).toEqual(prompt);
  vi.advanceTimersByTime(600001);
  expect(readPendingAccountPrompt()).toBeNull();expect(values.size).toBe(0);
 });
 it('rejects malformed, unsupported and future-expanded prompts; explicit cancellation removes the record',()=>{
  for(const record of ['{',JSON.stringify({mode:'unsupported',challengeId:'id',expiresAt:Date.now()+1000}),JSON.stringify({mode:'sign-in',challengeId:'id',expiresAt:Date.now()+1200000})]){
   values.set('adiguncabinlighting/pending-account-prompt-v1',record);expect(readPendingAccountPrompt()).toBeNull();
  }
  savePendingAccountPrompt({mode:'register',challengeId:'id',expiresAt:Date.now()+1000});clearPendingAccountPrompt();expect(readPendingAccountPrompt()).toBeNull();expect(values.size).toBe(0);
 });
});
