import {timeline} from './exchange.ts';
import {count,id,major,mod,names,type EventNote,type Instrument,type Score} from './music.ts';

const minor=[0,2,3,5,7,8,10];
const profiles=[
  [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],
  [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]
];
const stamp=(beat:number)=>Math.round(beat*1e6);
type Melody=ReturnType<typeof timeline>[number];
type Chord={degree:number;root:number;tones:number[];name:string;dim:boolean};
type Key={root:number;minor:boolean;chords:Chord[]};
type Measure={index:number;weights:number[];first:number[];last:number[];from:number;to:number};
export type HarmonyMeasure={index:number;at:number;name:string;notes:number[]};
export type Harmonization={key:{root:number;minor:boolean};melody:EventNote[];events:EventNote[];measures:HarmonyMeasure[]};

function playableChords(root:number,isMinor:boolean,keys:Set<number>){
  const scale=isMinor?minor:major;
  const triads:Chord[]=[];
  for(let degree=0;degree<scale.length;degree++){
    const bass=mod(root+scale[degree]);
    const tones=[0,2,4].map(step=>mod(root+scale[(degree+step)%scale.length]));
    const third=mod(tones[1]-bass),fifth=mod(tones[2]-bass),dim=fifth===6;
    if(tones.every(n=>keys.has(n)))triads.push({degree,root:bass,tones,name:names[bass]+(dim?'dim':third===3?'m':''),dim});
  }
  const dominant=mod(root+7);
  const seventh=[0,4,7,10].map(step=>mod(dominant+step));
  if(seventh.every(n=>keys.has(n)))triads.push({degree:4,root:dominant,tones:seventh,name:names[dominant]+'7',dim:false});
  return triads;
}
function chooseKey(melody:Melody[],keys:Set<number>,defaultRoot:number):Key{
  const weights=Array<number>(12).fill(0);
  for(const note of melody){
    const sorted=[...new Set(note.notes)].sort((a,b)=>b-a);
    sorted.forEach((pitch,i)=>{weights[mod(pitch)]+=note.beats*(note.uncertain?.45:1)*(i===0?1:.45);});
  }
  const total=weights.reduce((sum,n)=>sum+n,0);
  const ending=melody.findLast(e=>!e.uncertain)??melody.at(-1)!;
  const last=mod(Math.max(...ending.notes));
  const proposals:({value:number}&Key)[]=[];
  for(let root=0;root<12;root++){
    for(const isMinor of [false,true]){
      const chords=playableChords(root,isMinor,keys);
      if(!chords.some(chord=>chord.degree===0))continue;
      const scale=isMinor?minor:major;
      const profile=profiles[isMinor?1:0];
      let value=weights.reduce((sum,weight,pitch)=>{
        const relative=mod(pitch-root);
        return sum+(profile[relative]+(scale.includes(relative)?.6:0))*weight;
      },0)/total;
      value+=(last===root?.7:mod(last-root)===7?.19:0)+(root===defaultRoot&&!isMinor?.12:0);
      value+=chords.some(chord=>chord.degree===4)?.12:0;
      proposals.push({root,minor:isMinor,value,chords});
    }
  }
  const best=proposals.sort((a,b)=>b.value-a.value)[0];
  if(!best)throw Error('Cấu hình đàn hiện tại chưa có đủ phím để tạo hợp âm trưởng hoặc thứ.');
  return best;
}
function partition(melody:Melody[],bar:number):Measure[]{
  const map=new Map<number,Measure>();
  for(const event of melody){
    const end=event.start+event.beats;
    const notes=event.notes.map(n=>mod(n));
    for(let index=Math.floor(event.start/bar);index<=Math.floor((end-1e-8)/bar);index++){
      const from=Math.max(event.start,index*bar),to=Math.min(end,(index+1)*bar);
      const measure=map.get(index)??{index,weights:Array<number>(12).fill(0),first:notes,last:notes,from,to};
      const importance=(event.uncertain?.45:1)*(1.2-(from-index*bar)/bar*.25);
      for(const n of notes)measure.weights[n]+=(to-from)*importance/notes.length;
      measure.to=Math.max(measure.to,to);measure.last=notes;
      map.set(index,measure);
    }
  }
  return [...map.values()].sort((a,b)=>a.index-b.index);
}
function transition(before:Chord,after:Chord){
  if(before.name===after.name)return -.12;
  if(before.degree===4&&after.degree===0)return .65;
  if((before.degree===1||before.degree===3)&&after.degree===4)return .38;
  if(before.degree===0&&(after.degree===3||after.degree===4||after.degree===5))return .25;
  return .035*before.tones.filter(n=>after.tones.includes(n)).length;
}
function progression(key:Key,measures:Measure[]){
  const chords=key.chords;
  const trace:number[][]=[];
  let prior:number[]=[];
  for(const [i,measure] of measures.entries()){
    const weight=measure.weights.reduce((total,w)=>total+w,0);
    const begin=i===0||measure.index>measures[i-1].index+1;
    const end=i===measures.length-1||measures[i+1].index>measure.index+1;
    const links:number[]=[];
    const values=chords.map((chord,j)=>{
      const support=chord.tones.reduce((sum,pitch)=>sum+measure.weights[pitch],0)/weight;
      let score=support*2.5+(measure.weights[chord.root]/weight)*.36;
      score+=measure.first.some(pitch=>chord.tones.includes(pitch))?.18:0;
      score+=measure.last.some(pitch=>chord.tones.includes(pitch))?.15:0;
      score+=chord.degree===0?(begin?.35:0)+(end?.57:0):0;
      score-=chord.dim?.44:chord.tones.length>3?.19:0;
      if(begin){links[j]=-1;return score;}
      let best=-Infinity,k=0;
      for(const [p,value] of prior.entries()){
        const proposal=value+transition(chords[p],chord);
        if(proposal>best){best=proposal;k=p;}
      }
      links[j]=k;return score+best;
    });
    prior=values;trace.push(links);
    // Commit each phrase when we reach its last occupied bar.
    if(end)trace[i].push(values.indexOf(Math.max(...values)));
  }
  const selected:Chord[]=Array(measures.length);
  let curr=-1;
  for(let i=trace.length-1;i>=0;i--){
    if(trace[i].length>chords.length)curr=trace[i][chords.length];
    selected[i]=chords[curr];
    curr=trace[i][curr];
  }
  return selected;
}
function playablePitch(tone:number,tones:number[],busy:number[],keys:number[],inst:Instrument,ceiling:number,prior:number|undefined){
  if(busy.length>1)return;
  const center=(inst.notes.length-1)/2;
  const hand=(note:number)=>Math.sign(inst.notes.indexOf(note)-center);
  const melodyHand=busy.length?hand(busy[0]):0;
  let best:number|undefined,cost=Infinity;
  for(const pitch of keys){
    if(!tones.includes(mod(pitch))||busy.includes(pitch)||(melodyHand&&hand(pitch)===melodyHand))continue;
    const above=Math.max(0,pitch-ceiling);
    const rank=(mod(pitch)===tone?0:5)+above*.64+(prior===pitch?2.4:0)+pitch*.055;
    if(rank<cost){best=pitch;cost=rank;}
  }
  return best;
}
function arrangePulses(measures:Measure[],chosen:Chord[],meter:string,melody:Melody[],inst:Instrument,keys:number[]){
  const {bar,num,den,unit}=count(meter);
  const memory=new Map<number,Set<number>>();
  for(const event of melody){
    const key=stamp(event.start),group=memory.get(key)??new Set<number>();
    for(const n of event.notes)if(keys.includes(n))group.add(n);
    memory.set(key,group);
  }
  const pulses=num>=6&&num%3===0&&den===8
    ?Array.from({length:num},(_,i)=>({at:i*unit,tone:[0,2,1][i%3],bass:i%3===0}))
    :Array.from({length:num},(_,i)=>({at:(i===0?0:i+.5)*unit,tone:[0,2,1,3][i%4],bass:i===0}));
  const result:{event:EventNote;measure:number}[]=[];
  let scan=0;
  for(const [i,measure] of measures.entries()){
    const chord=chosen[i],barStart=measure.index*bar;
    while(scan<melody.length-1&&melody[scan].start+melody[scan].beats<=measure.from)scan++;
    const relevant:Melody[]=[];
    for(let j=scan;j<melody.length&&melody[j].start<measure.to;j++){
      if(melody[j].start+melody[j].beats>measure.from)relevant.push(melody[j]);
    }
    const nearby=Math.min(...relevant.flatMap(e=>e.notes));
    const used=new Set<number>();
    let prior:number|undefined;
    for(const pulse of pulses){
      const first=barStart+pulse.at;
      if(first<measure.from-1e-6&&pulse.at>0)continue;
      const anchor=Math.max(first,measure.from);
      for(const delay of [0,unit/4,unit/2]){
        const offset=Math.round((anchor+delay)*1e6)/1e6;
        const beats=Math.min(unit*.72,measure.to-offset);
        if(offset>32000||beats<.0625||used.has(stamp(offset)))continue;
        const busy=[...(memory.get(stamp(offset))??[])];
        const tone=chord.tones[pulse.tone]??chord.tones[2];
        const local=Math.min(...relevant.filter(e=>e.start<=offset&&offset<e.start+e.beats).flatMap(e=>e.notes));
        const ceiling=(Number.isFinite(local)?local:nearby)-1;
        const n=playablePitch(tone,chord.tones,busy,keys,inst,ceiling,prior);
        if(n===undefined)continue;
        used.add(stamp(offset));prior=n;
        const bass=pulse.bass&&n<=ceiling;
        result.push({measure:i,event:{notes:[n],offset,beats,layer:bass?'bass':'accompaniment',velocity:bass?.45:.31}});
        break;
      }
    }
  }
  return result;
}

export function harmonizeScore(score:Score,inst:Instrument):Harmonization{
  const melody=timeline(score.events).filter(e=>!e.layer||e.layer==='melody').sort((a,b)=>a.start-b.start);
  const sounding=melody.filter(e=>e.notes.length);
  if(!sounding.length)throw Error('Bản này cần nốt ở lớp Giai điệu để tạo phần đệm.');
  const budget=6000-melody.length;
  if(budget<1)throw Error('Bản này đã đủ 6.000 sự kiện. Chọn đoạn ngắn hơn để thêm phần đệm.');
  const keys=[...new Set(inst.notes)].sort((a,b)=>a-b);
  const key=chooseKey(sounding,new Set(keys.map(n=>mod(n))),inst.key);
  const measures=partition(sounding,count(score.meter).bar);
  const chosen=progression(key,measures);
  const allPulses=arrangePulses(measures,chosen,score.meter,sounding,inst,keys).sort((a,b)=>a.event.offset!-b.event.offset!);
  const pulses=allPulses.length>budget
    ?Array.from({length:budget},(_,i)=>allPulses[Math.floor(i*allPulses.length/budget)])
    :allPulses;
  if(!pulses.length)throw Error('Đoạn này cần thêm khoảng trống hoặc phím phù hợp để đặt phần đệm.');
  const usedByMeasure=Array.from({length:measures.length},()=>[] as number[]);
  for(const {event,measure} of pulses)usedByMeasure[measure].push(event.notes[0]);
  const arrangement=measures.map((measure,i)=>({index:measure.index,at:measure.from,name:chosen[i].name,notes:usedByMeasure[i]}));
  const source=melody.map(({start,...event}):EventNote=>({...event,offset:start,layer:'melody'}));
  return {key:{root:key.root,minor:key.minor},melody:source,
    events:[...source,...pulses.map(p=>p.event)].sort((a,b)=>a.offset!-b.offset!),
    measures:arrangement};
}
export function harmonyCopy(source:Score,harmony:Harmonization):Score{
  return {...source,id:id(),title:source.title.slice(0,155)+' · Có hợp âm đệm',
    key:names[harmony.key.root]+(harmony.key.minor?'m':''),events:harmony.events,
    source:'Hòa âm gợi ý theo giai điệu',version:'Đệm nhạc',verified:false,
    chordLabels:harmony.measures.map(({at,name})=>({at,name}))};
}
