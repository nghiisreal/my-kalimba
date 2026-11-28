import {escape,timeline} from './exchange.ts';
import {count,letter,noteNum,type Instrument,type Score} from './music.ts';

const tick=16;
const pageSize=12;
const lengths=[
  [96,'w',1],[64,'w',0],[48,'h',1],[32,'h',0],[24,'q',1],[16,'q',0],
  [12,'8',1],[8,'8',0],[6,'16',1],[4,'16',0],[3,'32',1],[2,'32',0],[1,'64',0]
] as const;
type Entry={at:number;length:number;notes:number[];indexes:number[];attack:boolean;tie:boolean;uncertain:boolean};
type Bar={n:number;entries:Entry[]};
type Fragment=Entry & {duration:string;dot:boolean};

export function sheetBars(score:Score):Bar[]{
  const barLength=Math.round(count(score.meter).bar*tick);
  const groups=new Map<number,Map<string,Entry>>();
  for(const [index,event] of timeline(score.events).entries()){
    let at=Math.max(0,Math.round(event.start*tick));
    let left=Math.max(1,Math.round(event.beats*tick)),attack=true;
    while(left>0){
      const bar=Math.floor(at/barLength),beat=at%barLength,length=Math.min(left,barLength-beat);
      const entries=groups.get(bar)??new Map<string,Entry>();
      const key=[beat,length,attack,left>length,event.notes.length>0].join('/');
      const old=entries.get(key);
      if(old){
        old.notes=[...new Set([...old.notes,...event.notes])].sort((a,b)=>a-b);
        old.indexes.push(index);old.uncertain||=event.uncertain===true;
      }else entries.set(key,{at:beat,length,notes:[...new Set(event.notes)].sort((a,b)=>a-b),indexes:[index],attack,tie:left>length,uncertain:event.uncertain===true});
      groups.set(bar,entries);
      at+=length;left-=length;attack=false;
    }
  }
  const sorted=[...groups.entries()].sort(([a],[b])=>a-b);
  const last=sorted.at(-1)?.[0]??-1;
  if(last>=0&&last<=Math.max(48,groups.size+30)){
    return Array.from({length:last+1},(_,n)=>({n,entries:[...(groups.get(n)?.values()??[])].sort((a,b)=>a.at-b.at)}));
  }
  return sorted.map(([n,entries])=>({n,entries:[...entries.values()].sort((a,b)=>a.at-b.at)}));
}
function fragments(entry:Entry):Fragment[]{
  const out:Fragment[]=[];
  let used=0;
  while(used<entry.length){
    const [length,duration,dot]=lengths.find(([n])=>n<=entry.length-used)!;
    out.push({...entry,at:entry.at+used,length,duration,dot:!!dot,attack:entry.attack&&used===0,tie:entry.tie||used+length<entry.length});
    used+=length;
  }
  return out;
}
const empty=(at:number,length:number):Entry=>({at,length,notes:[],indexes:[],attack:false,tie:false,uncertain:false});
function sheetVoices(entries:Entry[],barLength:number){
  const voices:{end:number;pieces:Fragment[]}[]=[];
  for(const entry of entries){
    let voice=voices.find(v=>v.end<=entry.at);
    if(!voice){voice={end:0,pieces:[]};voices.push(voice);}
    if(entry.at>voice.end)voice.pieces.push(...fragments(empty(voice.end,entry.at-voice.end)));
    voice.pieces.push(...fragments(entry));
    voice.end=entry.at+entry.length;
  }
  if(!voices.length)voices.push({end:0,pieces:[]});
  return voices.map(voice=>[...voice.pieces,...fragments(empty(voice.end,barLength-voice.end))]);
}
export function kalimbaNumber(note:number,inst:Instrument){
  return inst.notes.includes(note)?noteNum(note,inst.key):'×';
}
export function scoreAttacks(events:Score['events']){
  const packets=new Map<number,{time:number;notes:Set<number>;indexes:number[]}>();
  for(const [index,event] of timeline(events).entries()){
    const time=Number(event.start.toFixed(6));
    const packet=packets.get(time)??{time,notes:new Set<number>(),indexes:[]};
    event.notes.forEach(n=>packet.notes.add(n));
    packet.indexes.push(index);
    packets.set(time,packet);
  }
  return [...packets.values()].sort((a,b)=>a.time-b.time).map(event=>({...event,notes:[...event.notes].sort((a,b)=>a-b)}));
}
export function keyPlan(notes:number[],inst:Instrument){
  const playable=notes.filter(n=>inst.notes.includes(n));
  const missing=notes.filter(n=>!inst.notes.includes(n));
  const numbers=playable.map(n=>kalimbaNumber(n,inst)).join(' + ');
  const cue=!notes.length?'Dấu lặng · Chờ nốt sau'
    :missing.length?`Cần ${notes.length} nốt · Đàn có ${playable.length}/${notes.length} phím phù hợp · Thiếu ${missing.map(letter).join(', ')}`
    :playable.length===1?'Gảy phím '+numbers:'Gảy đồng thời '+playable.length+' phím '+numbers;
  return {playable,missing,cue};
}
export function keyDirection(note:number,inst:Instrument){
  const index=inst.notes.indexOf(note),center=(inst.notes.length-1)/2;
  if(index<0)return letter(note)+' · Thiếu phím';
  const hand=index<center?'Ngón cái trái':index>center?'Ngón cái phải':'Ngón thuận';
  return letter(note)+' · Phím '+kalimbaNumber(note,inst)+' · '+hand+' · Thứ '+(index+1)+' từ trái';
}
export function markSheetEvent(target:HTMLElement,index:number){
  target.querySelectorAll('[data-indices]').forEach(node=>{
    const selected=node.getAttribute('data-indices')?.split(',').includes(String(index));
    node.classList.toggle('active',!!selected);
  });
}
function chordLabelsByBar(chords:Score['chordLabels'],bar:number){
  const result=new Map<number,{at:number;name:string}[]>();
  for(const chord of chords??[]){
    const index=Math.floor(chord.at/bar);
    const labels=result.get(index)??[];
    labels.push(chord);result.set(index,labels);
  }
  return result;
}
export function sheetMarkup(bars:Bar[],page:number,inst:Instrument,action:string,namespace:string,chords?:Score['chordLabels'],meter='4/4'){
  if(!bars.length)return '<p class="guide">Thêm nốt hoặc phân tích âm thanh để hiện bản nhạc.</p>';
  const index=Math.max(0,Math.min(Math.floor((bars.length-1)/pageSize),page));
  const visible=bars.slice(index*pageSize,index*pageSize+pageSize);
  const controls=bars.length>pageSize?`<nav class="sheet-pager" aria-label="Trang bản nhạc">
    <button type="button" data-act="sheet-page" data-value="${namespace}:${index-1}" class="btn" ${index===0?'disabled':''}>Ô trước</button>
    <span>Ô ${visible[0].n+1}–${visible.at(-1)!.n+1} / ${bars.at(-1)!.n+1}</span>
    <button type="button" data-act="sheet-page" data-value="${namespace}:${index+1}" class="btn" ${(index+1)*pageSize>=bars.length?'disabled':''}>Ô sau</button>
  </nav>`:'';
  const labels=chordLabelsByBar(chords,count(meter).bar);
  const fallback=visible.map(bar=>`<div class="sheet-fallback-bar"><span>Ô ${bar.n+1}${labels.has(bar.n)?' · '+labels.get(bar.n)!.map(label=>escape(label.name)).join(' → '):''}</span><div>${bar.entries.filter(n=>n.attack).map(e=>`<button type="button" class="sheet-fallback-note" data-act="${action}" data-value="${e.indexes[0]}" data-indices="${e.indexes.join(',')}">
    <strong>${escape(e.notes.length?e.notes.map(n=>kalimbaNumber(n,inst)).join(' + '):'0')}</strong><small>${e.notes.map(letter).join(' + ')||'Nghỉ'}</small>
  </button>`).join('')}</div></div>`).join('');
  return `${controls}<div class="sheet-paper" data-sheet-id="${namespace}" data-sheet-page="${index}" tabindex="0" aria-label="Khuông nhạc và số Kalimba">
    <div class="sheet-fallback">${fallback}</div>
  </div>`;
}
export function pageForEvent(bars:Bar[],index:number){
  const i=bars.findIndex(b=>b.entries.some(e=>e.attack&&e.indexes.includes(index)));
  return Math.floor(Math.max(0,i)/pageSize);
}
export function currentSheetPage(bars:Bar[],page:number){
  return Math.max(0,Math.min(Math.floor(Math.max(0,bars.length-1)/pageSize),page));
}
const svgNS='http://www.w3.org/2000/svg';

export async function paintSheet(target:HTMLElement,bars:Bar[],inst:Instrument,meter:string,action:string,zoom=100,chords?:Score['chordLabels']){
  if(!bars.length)return;
  try{
    const {Accidental,Dot,Formatter,Renderer,Stave,StaveNote,StaveTie,Voice}=await import('vexflow');
    if(!target.isConnected)return;
    const page=Number(target.dataset.sheetPage||0);
    const visible=bars.slice(page*pageSize,(page+1)*pageSize);
    const {num,den,bar}=count(meter);
    const chordsByBar=chordLabelsByBar(chords,bar);
    const area=document.createElement('div');
    area.className='sheet-engraving';
    const renderer=new Renderer(area,Renderer.Backends.SVG);
    const context=renderer.getContext();
    const primaryWidth=Math.max(320,(target.clientWidth||900)*zoom/100);
    const prepared=visible.map(item=>{
      const voices=sheetVoices(item.entries,bar*tick).map(fragments=>{
        const notes=fragments.map(fragment=>{
          const keys=fragment.notes.map(n=>letter(n).toLowerCase().replace('♯','#').replace(/(-?\d+)$/,'/$1'));
          const note=new StaveNote({keys:keys.length?keys:['b/4'],duration:fragment.duration+(fragment.dot?'d':'')+(keys.length?'':'r'),autoStem:true});
          if(fragment.dot)Dot.buildAndAttach([note],{all:true});
          if(fragment.notes.some(n=>!inst.notes.includes(n)))note.setStyle({fillStyle:'#a4482c',strokeStyle:'#a4482c'});
          return {fragment,note};
        });
        return {notes,voice:new Voice({numBeats:num,beatValue:den}).setStrict(false).addTickables(notes.map(n=>n.note))};
      });
      const scores=voices.map(v=>v.voice);
      Accidental.applyAccidentals(scores,'C');
      const formatter=new Formatter().joinVoices(scores);
      const textWidth=item.entries.filter(e=>e.attack).reduce((sum,e)=>sum+Math.max(23,e.notes.length*25),0);
      const width=Math.max(151,formatter.preCalculateMinTotalWidth(scores)+66,textWidth+63);
      return {...item,voices,scores,formatter,width};
    });
    const rows:typeof prepared[]=[];
    let total=0;
    for(const item of prepared){
      if(!rows.length||total+item.width>primaryWidth){rows.push([]);total=0;}
      rows.at(-1)!.push(item);total+=item.width;
    }
    const maxWidth=Math.ceil(Math.max(primaryWidth,...rows.map(row=>row.reduce((sum,item)=>sum+item.width,0)+14)));
    const sizes=rows.map(row=>{
      const pitches=row.flatMap(item=>item.entries.flatMap(e=>e.notes));
      return {top:Math.max(0,Math.max(84,...pitches)-84)*3,bottom:Math.max(0,60-Math.min(60,...pitches))*3};
    });
    renderer.resize(maxWidth,Math.ceil(sizes.reduce((sum,size)=>sum+141+size.top+size.bottom,8)));
    const svg=area.querySelector('svg')!;
    let y=6;
    for(const [rowIndex,row] of rows.entries()){
      const size=sizes[rowIndex],minWidth=row.reduce((sum,item)=>sum+item.width,0);
      const added=Math.min(100,Math.max(0,primaryWidth-14-minWidth)/row.length);
      let x=7;
      const rowTies=new Map<number,{note:InstanceType<typeof StaveNote>;pitches:number[]}>();
      for(const [column,item] of row.entries()){
        const staveWidth=item.width+added;
        const stave=new Stave(x,y+size.top,staveWidth);
        if(column===0)stave.addClef('treble');
        if(rowIndex===0&&column===0)stave.addTimeSignature(meter);
        stave.setContext(context).draw();
        item.formatter.formatToStave(item.scores,stave);
        item.scores.forEach(v=>v.draw(context,stave));
        const labelY=y+size.top+108+size.bottom;
        context.setFont('Arial',11).fillText(String(item.n+1),x+3,y+size.top+26);
        const harmony=chordsByBar.get(item.n)??[];
        for(const [index,label] of harmony.entries()){
          const fraction=index===0?0:(label.at-item.n*bar)/bar;
          const at=x+32+Math.max(0,staveWidth-76)*fraction;
          context.setFont('Arial',12,'bold').fillText(label.name,at,y+size.top+26);
        }
        const labels=new Map<number,{x:number;notes:Set<number>;indexes:Set<number>;uncertain:boolean}>();
        const written=item.voices.flatMap(v=>v.notes).sort((a,b)=>a.fragment.at-b.fragment.at);
        for(const {fragment,note} of written){
          if(fragment.notes.length&&fragment.indexes.length){
            for(const index of fragment.indexes){
              const previous=rowTies.get(index);
              if(previous&&previous.note!==note){
                const pairs=fragment.notes.flatMap((pitch,i)=>previous.pitches.includes(pitch)?[[previous.pitches.indexOf(pitch),i]]:[]);
                if(pairs.length)new StaveTie({firstNote:previous.note,lastNote:note,firstIndexes:pairs.map(p=>p[0]),lastIndexes:pairs.map(p=>p[1])}).setContext(context).draw();
              }
              if(fragment.tie)rowTies.set(index,{note,pitches:fragment.notes});
              else rowTies.delete(index);
            }
          }
          if(!fragment.attack)continue;
          const at=note.getAbsoluteX()+note.getGlyphWidth()/2;
          const old=labels.get(fragment.at)??{x:at,notes:new Set<number>(),indexes:new Set<number>(),uncertain:false};
          fragment.notes.forEach(n=>old.notes.add(n));fragment.indexes.forEach(i=>old.indexes.add(i));old.uncertain||=fragment.uncertain;
          labels.set(fragment.at,old);
        }
        for(const label of labels.values()){
          const notes=[...label.notes].sort((a,b)=>a-b);
          const numbers=notes.map(n=>kalimbaNumber(n,inst)).join(' + ')||'0';
          const pitches=notes.map(letter).join(' + ')||'Nghỉ';
          const group=document.createElementNS(svgNS,'g');
          group.classList.add('sheet-note');
          if(numbers.includes('×'))group.classList.add('missing');
          group.setAttribute('data-act',action);group.setAttribute('data-value',String([...label.indexes][0]??0));
          group.setAttribute('data-indices',[...label.indexes].join(','));
          group.setAttribute('role','button');group.setAttribute('tabindex','0');
          group.setAttribute('aria-label',pitches+', số Kalimba '+numbers+(label.uncertain?', cần kiểm tra':''));
          const rect=document.createElementNS(svgNS,'rect');
          const hitWidth=Math.max(23,Math.max(numbers.length,pitches.length)*6+6);
          rect.setAttribute('x',String(label.x-hitWidth/2));rect.setAttribute('y',String(labelY-13));
          rect.setAttribute('width',String(hitWidth));rect.setAttribute('height','32');rect.setAttribute('rx','4');
          group.append(rect);
          for(const [i,text] of [numbers,pitches].entries()){
            const node=document.createElementNS(svgNS,'text');
            node.setAttribute('x',String(label.x));node.setAttribute('y',String(labelY+14*i));
            node.classList.add(i?'sheet-pitch':'sheet-number');
            node.textContent=text;group.append(node);
          }
          svg.append(group);
        }
        x+=staveWidth;
      }
      y+=141+size.top+size.bottom;
    }
    if(target.isConnected)target.replaceChildren(area);
  }catch(error){console.warn('Khuông nhạc',error);}
}
