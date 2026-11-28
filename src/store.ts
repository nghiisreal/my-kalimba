import {factory, type Instrument, type Score} from './music.ts';
export type Result = {date:number;title:string;seconds:number;bpm:number;correct:number;wrong:number;late:number;early:number;missed:number;extra:number;unobserved?:number;total:number;steady?:number;errors:{expected:string;actual:string;delta?:number;bar:number}[]};
export type Recording = {id:string;name:string;date:number;blob:Blob};
export type Catalog = {id:string;name:string;artist:string;album?:string;year?:string;genre?:string;url?:string};
export type Profile = {instruments:Instrument[]; instrumentId:string; done:string[]; recent?:string; favorites:string[]; scores:Score[]; results:Result[]; recordings:Recording[]; catalog:Catalog[]; theme:string; volume:number; reverb:number; readMode:string; micDevice?:string; latency:number; threshold:number; metBpm:number; metMeter:string; cache?:Record<string,{date:number;rows:Catalog[]}>};
export const defaults=():Profile=>({instruments:[factory(17),factory(21)],instrumentId:'17',done:[],favorites:[],scores:[],results:[],recordings:[],catalog:[],theme:'light',volume:.72,reverb:.12,readMode:'dual',latency:0,threshold:1,metBpm:72,metMeter:'4/4'});
function open(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const request=indexedDB.open('kalimba-academy',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('profile');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
}
let database:IDBDatabase|undefined;
export async function readProfile():Promise<Profile>{
  try {
    database=await open();
    const data=await new Promise<Profile|undefined>((resolve,reject)=>{
      const req=database!.transaction('profile').objectStore('profile').get('local');
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    return {...defaults(),...data};
  }catch{
    try {return {...defaults(),...JSON.parse(localStorage.getItem('kalimba-profile')||'{}')};}
    catch{return defaults();}
  }
}
export function writeProfile(state:Profile):Promise<void>{
  if(!database){
    try {localStorage.setItem('kalimba-profile',JSON.stringify({...state,recordings:[]}));return Promise.resolve();}
    catch(error){return Promise.reject(error);}
  }
  return new Promise((resolve,reject)=>{
    try {
      const tx=database!.transaction('profile','readwrite');
      tx.objectStore('profile').put(state,'local');
      tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    }catch(error){reject(error);}
  });
}
