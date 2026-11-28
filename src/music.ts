export type Layer = 'melody' | 'bass' | 'harmony' | 'accompaniment';
export type EventNote = {notes:number[]; beats:number; layer?:Layer; uncertain?:boolean; velocity?:number; offset?:number};
export type Score = {id:string; title:string; artist:string; bpm:number; meter:string; events:EventNote[]; key?:string; genre?:string; source?:string; grade?:string; version?:string; verified?:boolean; chordLabels?:{at:number;name:string}[]};
export type Instrument = {id:string; name:string; key:number; notes:number[]};
export const names = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export const solfege = ['Đô','Đô♯','Rê','Rê♯','Mi','Fa','Fa♯','Sol','Sol♯','La','La♯','Si'];
export const major = [0,2,4,5,7,9,11];
export const base17 = [86,83,79,76,72,69,65,62,60,64,67,71,74,77,81,84,88];
export const base21 = [...base17.slice(0,8),55,59,60,57,53,...base17.slice(9)];
export const meters = ['2/4','3/4','4/4','6/8','5/4','7/8','9/8','12/8'];
export const mod = (n:number,m=12) => ((n%m)+m)%m;
export const letter = (n:number) => names[mod(n)] + (Math.floor(n/12)-1);
export const hz = (n:number) => 440*2**((n-69)/12);
export const midiOf = (frequency:number) => 69+12*Math.log2(frequency/440);
export const noteNum = (n:number, key=0) => {
  const degree=major.indexOf(mod(n-key));
  const octave=Math.floor((n-60-key)/12);
  return (degree<0 ? '♯'+(major.indexOf(mod(n-key-1))+1) : String(degree+1)) + (octave>=0 ? '′'.repeat(octave) : '̣'.repeat(-octave));
};
export function parseNote(token:string,key=0):number {
  const numeric=/^([#♯b♭]?)([1-7])([.'′̣,_-]*)$/.exec(token.trim());
  if(numeric){
    const octaves=[...numeric[3]].reduce((sum,char)=>sum+(".'′".includes(char)?1:-1),0);
    const accidental=numeric[1] ? '#♯'.includes(numeric[1])?1:-1 : 0;
    return 60 + key + major[Number(numeric[2])-1] + 12*octaves + accidental;
  }
  const match=/^([A-Ga-g])([#♯b♭]?)(-?\d)$/.exec(token.trim());
  if(!match) return NaN;
  const accidental=match[2] ? '#♯'.includes(match[2]) ? 1 : -1 : 0;
  return (Number(match[3])+1)*12+names.indexOf(match[1].toUpperCase())+accidental;
}
export const normalize = (value:string) => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/đ/gi,'d').toLowerCase().trim();
export const within = (value:number,min:number,max:number) => Math.max(min,Math.min(max,value));
export const bpmOf = (value:number, fallback=72) => Number.isFinite(value) && value>0 ? within(Math.round(value),25,300) : fallback;
export const id = () => crypto.randomUUID?.() ?? (Date.now().toString(36)+Math.random().toString(36).slice(2));
export function factory(size=17,key=0):Instrument {
  return {id:String(size),name:`Kalimba ${size} phím`,key,notes:(size===21?base21:base17).map(n=>n+key)};
}
export function count(meter:string) {
  const [num,den]=meter.split('/').map(Number);
  return {num,den,unit:4/den,bar:num*4/den};
}
export function parseTab(text:string,key=0):EventNote[] {
  return text.trim().split(/[\s|]+/).filter(Boolean).map(token=>{
    const [content, length='1', layer] = token.split(':');
    const beats=Number(length);
    const notes=/^(0|-|R)$/i.test(content) ? [] : content.replace(/^\[/,'').replace(/\]$/,'').split(/[+,]/).map(n=>parseNote(n,key));
    if(!(beats>=0.0625&&beats<=32)||notes.some(n=>!Number.isInteger(n)||n<0||n>127)||notes.length>12 || (layer&&!isLayer(layer))) throw Error('Kiểm tra ô “'+token+'”. Dùng C4, 1′, C4+E4 hoặc 0. Thêm :2 để tạo nốt dài hai phách.');
    return {notes,beats,...(layer&&isLayer(layer)?{layer}:{})};
  });
}
export function toTab(events:EventNote[],mode='letter',key=0) {
  return events.map(e=>(e.notes.map(n=>mode==='number'?noteNum(n,key):letter(n)).join('+')||'0')+(e.beats!==1||e.layer?':'+e.beats:'')+(e.layer?':'+e.layer:'')).join(' ');
}
export const layers: Layer[] = ['melody','bass','harmony','accompaniment'];
export const isLayer = (layer:unknown):layer is Layer => layers.includes(layer as Layer);
export const counts = (events:EventNote[]) => events.reduce((all,e)=>(all.push((all.at(-1)??0)+e.beats),all),[] as number[]);
export function fits(events:EventNote[], notes:number[]) {
  return [...new Set(events.flatMap(e=>e.notes).filter(n=>!notes.includes(n)))].sort((a,b)=>a-b);
}
export function transpositions(events:EventNote[],notes:number[]) {
  return Array.from({length:25},(_,i)=>i-12).map(shift=>({shift,missing:fits(events.map(e=>({...e,notes:e.notes.map(n=>n+shift)})),notes).length})).sort((a,b)=>a.missing-b.missing||Math.abs(a.shift)-Math.abs(b.shift));
}
export const makeEvents = (text:string) => parseTab(text);
export function validateScore(input:unknown):Score {
  const s=input as Score;
  if(!s||typeof s.title!=='string'||!s.title.trim()||s.title.length>180||!Array.isArray(s.events)||!s.events.length||s.events.length>6000||!meters.includes(s.meter)||!Number.isFinite(s.bpm)||s.bpm<25||s.bpm>300) throw Error('Bản nhạc JSON không hợp lệ.');
  const events=s.events.map(e=>{
    if(!e||!Array.isArray(e.notes)||e.notes.length>12||e.notes.some(n=>!Number.isInteger(n)||n<0||n>127)||!Number.isFinite(e.beats)||e.beats<0.0625||e.beats>32||(e.layer&&!isLayer(e.layer))||(e.offset!==undefined&&(!Number.isFinite(e.offset)||e.offset<0||e.offset>32000))) throw Error('Bản nhạc chứa nốt hoặc trường độ không hợp lệ.');
    return {notes:e.notes,beats:e.beats,layer:e.layer,uncertain:e.uncertain===true,offset:e.offset,velocity:typeof e.velocity==='number'&&Number.isFinite(e.velocity)?within(e.velocity,0,1):undefined};
  });
  const string=(v:unknown)=>typeof v==='string'?v.slice(0,200):undefined;
  const chordLabels=Array.isArray(s.chordLabels)?s.chordLabels.filter(c=>c&&typeof c.name==='string'&&Number.isFinite(c.at)&&c.at>=0&&c.at<=32000).slice(0,6000).map(c=>({at:c.at,name:c.name.slice(0,24)})):undefined;
  return {chordLabels,id:string(s.id)||id(),title:s.title,artist:string(s.artist)||'Bản nhạc cá nhân',bpm:s.bpm,meter:s.meter,events,key:string(s.key),genre:string(s.genre),source:string(s.source),grade:string(s.grade),version:string(s.version),verified:s.verified===true};
}
export function pitch(frame:Float32Array,rate:number,min=150,max=1500) {
  let average=0;
  for(const v of frame) average+=v;
  average/=frame.length;
  let energy=0;
  for(const v of frame) energy+=(v-average)**2;
  const rms=Math.sqrt(energy/frame.length);
  if(rms<.00075) return {frequency:0,confidence:0,rms};
  const start=Math.max(2,Math.floor(rate/max));
  const end=Math.min(Math.ceil(rate/min),frame.length>>1);
  const scores=new Float32Array(end+1);
  const window=frame.length-end;
  let sum=0,best=1,peak=0,first=0;
  for(let l=1;l<=end;l++) {
    let diff=0;
    for(let i=0;i<window;i+=2) diff+=(frame[i]-frame[i+l])**2;
    sum+=diff;
    scores[l]=sum>0? diff*l/sum:1;
    if(l>=start&&scores[l]<best){best=scores[l];peak=l;}
    if(l>start&&scores[l-1]<.17&&scores[l-1]<scores[l-2]&&scores[l-1]<=scores[l]){first=l-1;break;}
  }
  peak=first||peak;
  if(!peak) return {frequency:0,confidence:0,rms};
  const a=scores[peak-1]??scores[peak],b=scores[peak],c=scores[peak+1]??scores[peak];
  const shift=(a-2*b+c) ? within(.5*(a-c)/(a-2*b+c),-.5,.5):0;
  return {frequency:rate/(peak+shift),confidence:1-b,rms};
}
