import {id,mod,names,type Instrument,type Score} from './music.ts';
import {scoreAttacks} from './score-sheet.ts';

export type ArrangementMode='keep'|'fit';
type KeyMatch={key:number;offset:number;octaves:number};
export type KeyChange=KeyMatch & {original:number;count:number};
export type Arrangement={shift:number;events:Score['events'];changes:KeyChange[];substitutions:number;octaveMoves:number;merged:number};

const signedInterval=(n:number)=>mod(n+6)-6;
const compare=(a:number[],b:number[])=>{
  for(const [i,cost] of a.entries())if(cost!==b[i])return cost-b[i];
  return 0;
};
function candidates(keys:number[],target:number):KeyMatch[]{
  return keys.map(key=>{
    const offset=signedInterval(key-target);
    return {key,offset,octaves:(key-target-offset)/12};
  }).sort((a,b)=>compare(
    [Math.abs(a.offset),Math.abs(a.octaves),Math.abs(a.key-target),-a.key],
    [Math.abs(b.offset),Math.abs(b.octaves),Math.abs(b.key-target),-b.key]));
}
function matcher(inst:Instrument,shift:number){
  const keys=[...new Set(inst.notes)].filter(n=>Number.isInteger(n)&&n>=0&&n<=127);
  if(!keys.length)throw Error('Cấu hình đàn chưa có phím để chuyển bản nhạc.');
  const cache=new Map<number,KeyMatch[]>();
  return (original:number)=>{
    let list=cache.get(original);
    if(!list){list=candidates(keys,original+shift);cache.set(original,list);}
    return list;
  };
}
function matchAttack(notes:number[],options:ReturnType<typeof matcher>){
  const used=new Set<number>();
  const matches=new Map<number,KeyMatch>();
  const ranked=notes.map(original=>({original,choices:options(original)}));
  ranked.sort((a,b)=>compare(
    [Math.abs(a.choices[0].offset),Math.abs(a.choices[0].octaves),a.original],
    [Math.abs(b.choices[0].offset),Math.abs(b.choices[0].octaves),b.original]));
  for(const {original,choices} of ranked){
    const best=choices.find(choice=>!used.has(choice.key))??choices[0];
    used.add(best.key);
    matches.set(original,best);
  }
  return {matches,merged:ranked.length-used.size};
}
export function suggestedKeys(notes:number[],inst:Instrument){
  const {matches}=matchAttack(notes,matcher(inst,0));
  return [...matches].filter(([original,key])=>original!==key.key).map(([original,key])=>({original,...key}));
}
function bestShift(notes:number[],inst:Instrument){
  const tally=new Map<number,number>();
  for(const n of notes)tally.set(n,(tally.get(n)??0)+1);
  const shifts=Array.from({length:25},(_,i)=>i-12);
  const rank=shifts.map(shift=>{
    const options=matcher(inst,shift);
    let altered=0,distance=0,register=0;
    for(const [note,count] of tally){
      const choice=options(note)[0];
      if(choice.offset)altered+=count;
      distance+=Math.abs(choice.offset)*count;
      register+=Math.abs(choice.octaves)*count;
    }
    return {shift,cost:[altered,distance,register,Math.abs(shift),shift]};
  });
  return rank.sort((a,b)=>compare(a.cost,b.cost))[0].shift;
}
export function adaptArrangement(source:Score,inst:Instrument,mode:ArrangementMode):Arrangement{
  const attacks=scoreAttacks(source.events);
  const shift=mode==='fit'?bestShift(attacks.flatMap(attack=>attack.notes),inst):0;
  const options=matcher(inst,shift);
  const events=source.events.map(event=>({...event,notes:[...event.notes]}));
  const changed=new Map<string,KeyChange>();
  let substitutions=0,octaveMoves=0,merged=0;
  for(const attack of attacks){
    const plan=matchAttack(attack.notes,options);
    merged+=plan.merged;
    const seen=new Set<number>();
    for(const index of attack.indexes){
      const event=events[index];
      event.notes=[...new Set(event.notes.map(original=>plan.matches.get(original)!.key))];
      // A duplicated key cannot sound twice at one attack, even across arrangement layers.
      event.notes=event.notes.filter(key=>{
        if(seen.has(key))return false;
        seen.add(key);return true;
      });
    }
    for(const [original,match] of plan.matches){
      if(match.offset)substitutions++;
      if(match.octaves)octaveMoves++;
      if(original===match.key)continue;
      const key=original+':'+match.key;
      const prior=changed.get(key);
      if(prior)prior.count++;
      else changed.set(key,{original,...match,count:1});
    }
  }
  const changes=[...changed.values()].sort((a,b)=>a.original-b.original||a.key-b.key);
  return {shift,events,changes,substitutions,octaveMoves,merged};
}
export const halfSteps=(n:number)=>(n>0?'+':'')+n;
export function changeDescription(change:KeyMatch,shift:number){
  return [
    shift?'Dịch tông '+halfSteps(shift)+' nửa cung':'',
    change.octaves?'Đổi '+halfSteps(change.octaves)+' quãng tám':'',
    change.offset?'Gần đúng '+halfSteps(change.offset)+' nửa cung':''
  ].filter(Boolean).join(' · ');
}
export function arrangementScore(source:Score,model:Arrangement):Score{
  const key=source.key?names.indexOf(source.key.replace('#','♯')):-1;
  const title=source.title.slice(0,150)+' · Bản chơi được';
  const transposedKey=key>=0?names[mod(key+model.shift)]:undefined;
  return {
    ...source,id:id(),title,key:transposedKey,events:model.events,
    source:'Bản chơi được · '+(model.substitutions?'có thay nốt gần đúng':model.shift?'đã chuyển tông':'đã đổi quãng tám'),
    chordLabels:model.changes.length?undefined:source.chordLabels,verified:false
  };
}
