import {Midi} from '@tonejs/midi/dist/Midi.js';
import {bpmOf,count,id,letter,meters,names,normalize,parseNote,validateScore,within,type EventNote,type Score} from './music.ts';
import type {Catalog} from './store.ts';

export const escape=(v:unknown)=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function safeURL(value:string|undefined) {
  try{const u=new URL(value||'');return u.protocol==='https:'?u.href:'';}catch{return '';}
}
export function download(data:Blob|string,name:string,type='text/plain'){
  const url=URL.createObjectURL(typeof data==='string'?new Blob([data],{type}):data);
  const a=document.createElement('a');a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
export function timeline(events:EventNote[]) {
  let cursor=0;
  return events.map(e=>{
    const start=e.offset??cursor;
    if(e.offset===undefined)cursor+=e.beats;
    return {...e,start};
  });
}
export function writeMidi(s:Score){
  const midi=new Midi();
  midi.header.name=String.fromCharCode(...new TextEncoder().encode(s.title));
  midi.header.setTempo(s.bpm);
  const {num,den}=count(s.meter);
  midi.header.timeSignatures.push({ticks:0,timeSignature:[num,den]});
  const byLayer=new Map<string,ReturnType<Midi['addTrack']>>();
  for(const e of timeline(s.events)){
    if (!e.notes.length) continue;
    const key=e.layer||'melody';
    if(!byLayer.has(key)){const track=midi.addTrack();track.name=key;track.instrument.number=108;byLayer.set(key,track);}
    for(const note of e.notes) byLayer.get(key)!.addNote({midi:note,ticks:Math.round(e.start*midi.header.ppq),durationTicks:Math.max(1,Math.round(e.beats*midi.header.ppq)),velocity:e.velocity??.68});
  }
  return new Blob([new Uint8Array(midi.toArray())],{type:'audio/midi'});
}
export function readMIDI(buffer:ArrayBuffer,title:string):Score {
  const midi=new Midi(buffer), measure=midi.header.timeSignatures[0], meter=measure?.timeSignature.join('/')||'4/4';
  const grouped=new Map<string,EventNote>();
  const clampBeat=(n:number)=>Math.round(n*10000)/10000;
  midi.tracks.filter(t=>!t.channel||t.channel!==9).forEach((track,i)=>{
    const layer=i===0?'melody':/bass/i.test(track.name)?'bass':'harmony';
    for(const n of track.notes){
      const offset=clampBeat(n.ticks/midi.header.ppq),beats=within(clampBeat(n.durationTicks/midi.header.ppq),.0625,32);
      const key=offset+'|'+beats+'|'+layer;
      if(grouped.get(key)?.notes.includes(n.midi))continue;
      const e=grouped.get(key);
      if(e && e.notes.length<12)e.notes.push(n.midi);
      else grouped.set(e?key+'|'+n.midi:key,{offset,beats,layer,notes:[n.midi],velocity:n.velocity});
    }
  });
  let headerTitle=midi.header.name;
  if(headerTitle){
    try{ headerTitle=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(headerTitle,c=>c.charCodeAt(0))); }
    catch{ /* Keep legacy MIDI text encoded as single-byte characters. */ }
  }
  return validateScore({title:headerTitle||title,bpm:bpmOf(midi.header.tempos[0]?.bpm??72),meter:meters.includes(meter)?meter:'4/4',artist:'MIDI cá nhân',source:'MIDI · tempo và nhịp đầu',events:[...grouped.values()].sort((a,b)=>a.offset!-b.offset!)});
}
export function readXML(xml:string,title:string):Score {
  if(/<!ENTITY/i.test(xml)) throw Error('MusicXML chứa khai báo thực thể không được hỗ trợ.');
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror')||doc.documentElement.localName!=='score-partwise') throw Error('Cần MusicXML dạng score-partwise chưa nén.');
  const time=doc.querySelector('time');
  const meter=time?.querySelector('beats')?.textContent+'/'+time?.querySelector('beat-type')?.textContent;
  const tempo=Number(doc.querySelector('sound[tempo]')?.getAttribute('tempo')||doc.querySelector('per-minute')?.textContent||72);
  const parts=[...doc.documentElement.children].filter(n=>n.localName==='part');
  const events:EventNote[]=[];
  for(const [idx,part] of parts.entries()){
    let cursor=0, divisions=1;
    for(const measure of [...part.children]){
      let last:EventNote|undefined;
      for(const item of [...measure.children]){
        const d=Number(item.querySelector('duration')?.textContent||0)/divisions;
        if(item.localName==='attributes')divisions=Number(item.querySelector('divisions')?.textContent)||divisions;
        if(item.localName==='backup')cursor=Math.max(0,cursor-d);
        if(item.localName==='forward')cursor+=d;
        if(item.localName!=='note'||d<=0)continue;
        const p=item.querySelector('pitch');
        const accidental=Number(p?.querySelector('alter')?.textContent??0);
        const n=p?parseNote((p.querySelector('step')?.textContent||'')+(p.querySelector('octave')?.textContent||''))+accidental:NaN;
        if(p&&!Number.isInteger(n))throw Error('MusicXML có cao độ vi cung chưa hỗ trợ.');
        if(item.querySelector('chord')&&last&&p){last.notes.push(n);continue;}
        const layer=idx===0?'melody':idx===1?'bass':'harmony';
        last={offset:cursor,beats:within(d,.0625,32),notes:p?[n]:[],layer};
        events.push(last);cursor+=d;
      }
    }
  }
  return validateScore({title:doc.querySelector('work-title,movement-title')?.textContent||title,bpm:bpmOf(tempo),meter:meters.includes(meter)?meter:'4/4',artist:doc.querySelector('creator[type="composer"]')?.textContent||'MusicXML cá nhân',source:'MusicXML · tempo và nhịp đầu',events:events.sort((a,b)=>a.offset!-b.offset!)});
}
function xmlN(midi:number){
  const n=letter(midi);
  return '<pitch><step>'+n[0]+'</step>'+(n.includes('♯')?'<alter>1</alter>':'')+'<octave>'+Math.floor(midi/12-1)+'</octave></pitch>';
}
export function writeXML(s:Score) {
  const divisions=96,{num,den,bar}=count(s.meter), measureTicks=bar*divisions;
  const timed=timeline(s.events), layerNames=[...new Set(timed.map(e=>e.layer||'melody'))];
  let parts='';
  for(let part=0;part<layerNames.length;part++){
    const groups=new Map<number,string[]>();
    const clocks=new Map<number,number>();
    for(const event of timed.filter(e=>(e.layer||'melody')===layerNames[part]).sort((a,b)=>a.start-b.start)){
      let start=Math.round(event.start*divisions),left=Math.round(event.beats*divisions), continuation=false;
      while(left>0){
        const index=Math.floor(start/measureTicks),off=start%measureTicks,d=Math.min(left,measureTicks-off);
        const content=groups.get(index)??[];
        const prev=clocks.get(index)??0;
        if(off>prev)content.push('<forward><duration>'+(off-prev)+'</duration></forward>');
        if(off<prev)content.push('<backup><duration>'+(prev-off)+'</duration></backup>');
        (event.notes.length?event.notes:[null]).forEach((n,i)=>{
          const ties=n===null?'':(continuation?'<tie type="stop"/>':'')+(left>d?'<tie type="start"/>':'');
          content.push('<note>'+(i?'<chord/>':'')+(n===null?'<rest/>':xmlN(n))+'<duration>'+d+'</duration>'+ties+'</note>');
        });
        clocks.set(index,off+d);groups.set(index,content);left-=d;start+=d;continuation=true;
      }
    }
    const last=Math.max(0,...groups.keys());
    parts+='<part id="P'+(part+1)+'">';
    for(let i=0;i<=last;i++)parts+='<measure number="'+(i+1)+'">'+(i===0?'<attributes><divisions>'+divisions+'</divisions><time><beats>'+num+'</beats><beat-type>'+den+'</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><direction><sound tempo="'+s.bpm+'"/></direction>':'')+(groups.get(i)?.join('')||'<note><rest measure="yes"/><duration>'+measureTicks+'</duration></note>')+'</measure>';
    parts+='</part>';
  }
  return '<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>'+escape(s.title)+'</work-title></work><part-list>'+layerNames.map((layer,i)=>'<score-part id="P'+(i+1)+'"><part-name>'+layer+'</part-name></score-part>').join('')+'</part-list>'+parts+'</score-partwise>';
}
type Apple={trackId:number;artistName:string;trackName:string;collectionName?:string;releaseDate?:string;primaryGenreName?:string;trackViewUrl?:string;kind?:string};
export async function searchMusic(query:string):Promise<Catalog[]> {
  const url=safeURL(query);
  if(url){
    const parsed=new URL(url),host=parsed.hostname.replace(/^www\./,'');
    if(host==='open.spotify.com'||host==='youtube.com'||host==='music.youtube.com'||host==='youtu.be'){
      const request=host==='open.spotify.com'?'https://open.spotify.com/oembed?url=':'https://www.youtube.com/oembed?format=json&url=';
      try{
        const r=await fetch(request+encodeURIComponent(url),{signal:AbortSignal.timeout(6500)});
        if(!r.ok)throw Error();
        const j=await r.json();
        if(typeof j.title==='string')return [{id:url,name:j.title,artist:j.author_name||'',url}];
      }catch{/* allow direct official source */}
      return [{id:url,name:'Liên kết '+host,artist:'Mở nguồn để xác định bài hát',url}];
    }
    throw Error('Hỗ trợ URL YouTube, YouTube Music và Spotify.');
  }
  if(query.trim().length<2)throw Error('Nhập ít nhất hai ký tự.');
  const collect=async (term:string)=>{
    const res=await fetch('https://itunes.apple.com/search?'+new URLSearchParams({term,country:'VN',entity:'song',limit:'24'}),{signal:AbortSignal.timeout(9000)});
    if(!res.ok)throw Error(res.status===429?'Nguồn tìm kiếm đang giới hạn lượt.':'Nguồn tìm kiếm tạm thời không khả dụng.');
    const payload=await res.json();
    return (payload.results as Apple[]).filter(x=>x.trackId&&x.trackName).map(x=>({id:'apple-'+x.trackId,name:x.trackName,artist:x.artistName,album:x.collectionName,year:x.releaseDate?.slice(0,4),genre:x.primaryGenreName,url:safeURL(x.trackViewUrl)}));
  };
  try {
    const rows=await collect(query);
    return rows.length?rows:normalize(query)!==query.trim().toLowerCase()?await collect(normalize(query)):rows;
  }catch{
    const res=await fetch('https://musicbrainz.org/ws/2/recording/?'+new URLSearchParams({query:query.replace(/[+\-!(){}\[\]^"~*?:\\/]/g,' '),fmt:'json',limit:'15'}),{signal:AbortSignal.timeout(8500)});
    if(!res.ok)throw Error('Nguồn tìm kiếm đang gián đoạn. Bạn vẫn có thể mở các bản đã lưu.');
    const payload=await res.json();
    return (payload.recordings||[]).map((x:{id:string;title:string;'artist-credit'?:{name:string}[];'first-release-date'?:string})=>({id:'mb-'+x.id,name:x.title,artist:x['artist-credit']?.map(n=>n.name).join(', ')||'',year:x['first-release-date']?.slice(0,4),url:'https://musicbrainz.org/recording/'+encodeURIComponent(x.id)}));
  }
}
export function newScore(title:string,events:EventNote[],bpm=72,meter='4/4'):Score{
  return {id:id(),title,artist:'Bản nhạc cá nhân',events,bpm,meter,key:names[0],verified:false};
}
